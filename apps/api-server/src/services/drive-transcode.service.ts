import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

export type DrivePlaybackStrategy = 'passthrough' | 'remux' | 'transcode';

export interface DriveMediaProbeResult {
    fileId: string;
    name: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
    durationSec: number | null;
    container: string | null;
    videoCodec: string | null;
    videoProfile: string | null;
    pixFmt: string | null;
    width: number | null;
    height: number | null;
    audioCodec: string | null;
    strategy: DrivePlaybackStrategy;
    reason: string;
}

export interface DriveFileMetadata {
    name: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
    durationSec: number | null;
}

export interface ProbeMediaOptions {
    fileId: string;
    targetUrl: string;
    authToken?: string;
    metadata?: DriveFileMetadata | null;
    preflightContentType?: string | null;
    preflightTotalSizeBytes?: number | null;
    signal?: AbortSignal;
}

export interface SpawnTranscodeOptions {
    fileId: string;
    targetUrl: string;
    authToken?: string;
    strategy: 'remux' | 'transcode';
    startSec: number;
    durationSec: number | null;
    signal?: AbortSignal;
}

export interface SpawnTranscodeResult {
    stream: ReadableStream<Uint8Array>;
    strategy: 'remux' | 'transcode';
    clampedStartSec: number;
}

interface ProbeCacheEntry {
    result: DriveMediaProbeResult;
    expiresAt: number;
}

interface ActiveTranscodeSession {
    id: string;
    process: ChildProcess;
    fileId: string;
    startedAt: number;
}

interface ParsedFfprobeStream {
    codec_type?: string;
    codec_name?: string;
    profile?: string;
    pix_fmt?: string;
    width?: number;
    height?: number;
    duration?: string;
}

interface ParsedFfprobeFormat {
    format_name?: string;
    duration?: string;
    size?: string;
}

interface ParsedFfprobeOutput {
    streams?: ParsedFfprobeStream[];
    format?: ParsedFfprobeFormat;
}

const PROBE_CACHE_TTL_MS = 5 * 60 * 1000;
const PROBE_CACHE_MAX_ENTRIES = 100;
const FFPROBE_TIMEOUT_MS = 12_000;
const FFMPEG_FIRST_BYTE_TIMEOUT_MS = 25_000;
const STDERR_TAIL_MAX_BYTES = 4096;

const probeCache = new Map<string, ProbeCacheEntry>();
let activeSession: ActiveTranscodeSession | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function getOptionalString(obj: Record<string, unknown>, key: string): string | undefined {
    const val = obj[key];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
}

function getOptionalPositiveInt(obj: Record<string, unknown>, key: string): number | undefined {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return Math.round(val);
    }
    if (typeof val === 'string') {
        const parsed = Number.parseInt(val, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
        }
    }
    return undefined;
}

function parsePositiveFloat(value: string | undefined): number | null {
    if (!value) return null;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parsePositiveInt(value: string | undefined): number | null {
    if (!value) return null;
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseFfprobeOutput(rawJson: string): ParsedFfprobeOutput {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
        throw new Error('ffprobe 출력 JSON 형식이 올바르지 않습니다.');
    }

    const streamsRaw = parsed.streams;
    const streams: ParsedFfprobeStream[] = [];
    if (Array.isArray(streamsRaw)) {
        for (const item of streamsRaw) {
            if (!isRecord(item)) continue;
            streams.push({
                codec_type: getOptionalString(item, 'codec_type'),
                codec_name: getOptionalString(item, 'codec_name'),
                profile: getOptionalString(item, 'profile'),
                pix_fmt: getOptionalString(item, 'pix_fmt'),
                width: getOptionalPositiveInt(item, 'width'),
                height: getOptionalPositiveInt(item, 'height'),
                duration: getOptionalString(item, 'duration'),
            });
        }
    }

    let format: ParsedFfprobeFormat | undefined;
    if (isRecord(parsed.format)) {
        format = {
            format_name: getOptionalString(parsed.format, 'format_name'),
            duration: getOptionalString(parsed.format, 'duration'),
            size: getOptionalString(parsed.format, 'size'),
        };
    }

    return { streams, format };
}

function isSafe8Bit420(pixFmt: string | null): boolean {
    return pixFmt === 'yuv420p' || pixFmt === 'yuvj420p';
}

function isBrowserCompatibleAudio(codec: string | null, isWebmContainer: boolean): boolean {
    if (!codec) return true; // 오디오 트랙 없음
    const lower = codec.toLowerCase();
    if (isWebmContainer) {
        return lower === 'opus' || lower === 'vorbis';
    }
    return (
        lower === 'aac' ||
        lower === 'mp3' ||
        lower === 'opus' ||
        lower === 'vorbis' ||
        lower === 'flac' ||
        lower.startsWith('pcm_')
    );
}

function decidePlaybackStrategy(params: {
    name: string | null;
    mimeType: string | null;
    container: string | null;
    videoCodec: string | null;
    videoProfile: string | null;
    pixFmt: string | null;
    audioCodec: string | null;
}): { strategy: DrivePlaybackStrategy; reason: string } {
    const ext = params.name ? path.extname(params.name).toLowerCase() : '';
    const mime = (params.mimeType || '').split(';')[0].trim().toLowerCase();
    const formatNames = (params.container || '')
        .toLowerCase()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const isQuickTimeMov = ext === '.mov' || mime === 'video/quicktime';
    const isMkv = ext === '.mkv' || mime === 'video/x-matroska' || mime === 'video/matroska';
    const isMp4Container =
        !isQuickTimeMov &&
        (ext === '.mp4' ||
            ext === '.m4v' ||
            mime === 'video/mp4' ||
            mime === 'application/mp4' ||
            formatNames.includes('mp4'));
    const isWebmContainer =
        !isMkv &&
        (ext === '.webm' ||
            mime === 'video/webm' ||
            (formatNames.includes('webm') && !formatNames.includes('matroska')));

    const videoCodec = params.videoCodec ? params.videoCodec.toLowerCase() : null;
    const pixFmt = params.pixFmt ? params.pixFmt.toLowerCase() : null;
    const audioCodec = params.audioCodec ? params.audioCodec.toLowerCase() : null;

    const is8BitH264 =
        videoCodec === 'h264' &&
        isSafe8Bit420(pixFmt) &&
        !/10/i.test(params.videoProfile || '');

    const isNativeVpOrAv1 =
        (videoCodec === 'vp8' || videoCodec === 'vp9' || videoCodec === 'av1') &&
        isSafe8Bit420(pixFmt);

    const isNativeVideoInContainer = isMp4Container
        ? is8BitH264 || isNativeVpOrAv1
        : isWebmContainer
          ? isNativeVpOrAv1
          : false;

    if (
        (isMp4Container || isWebmContainer) &&
        isNativeVideoInContainer &&
        isBrowserCompatibleAudio(audioCodec, isWebmContainer)
    ) {
        return {
            strategy: 'passthrough',
            reason: `네이티브 지원 컨테이너(${isWebmContainer ? 'WebM' : 'MP4'}) 및 호환 코덱(${videoCodec || 'unknown'}/${audioCodec || 'none'})`,
        };
    }

    if (is8BitH264) {
        return {
            strategy: 'remux',
            reason: `8-bit H.264(${pixFmt}) 무손실 fMP4 리먹싱 (컨테이너=${params.container || ext || mime || 'unknown'}, 오디오=${audioCodec || 'none'})`,
        };
    }

    return {
        strategy: 'transcode',
        reason: `브라우저 미지원 코덱/포맷(${videoCodec || 'unknown'}/${pixFmt || 'unknown'}) 경량 720p 트랜스코딩`,
    };
}

function appendStderrTail(current: Buffer, chunk: Buffer): Buffer {
    const combined = current.length === 0 ? chunk : Buffer.concat([current, chunk]);
    if (combined.length <= STDERR_TAIL_MAX_BYTES) {
        return combined;
    }
    return combined.subarray(combined.length - STDERR_TAIL_MAX_BYTES);
}

function createAbortError(message = 'Aborted'): Error {
    const err = new Error(message);
    err.name = 'AbortError';
    return err;
}

function setCachedProbe(fileId: string, result: DriveMediaProbeResult): void {
    if (probeCache.has(fileId)) {
        probeCache.delete(fileId);
    } else if (probeCache.size >= PROBE_CACHE_MAX_ENTRIES) {
        const oldestKey = probeCache.keys().next().value;
        if (typeof oldestKey === 'string') {
            probeCache.delete(oldestKey);
        }
    }
    probeCache.set(fileId, {
        result,
        expiresAt: Date.now() + PROBE_CACHE_TTL_MS,
    });
}

function killProcessSafely(proc: ChildProcess): void {
    try {
        if (proc.exitCode === null && proc.signalCode === null) {
            proc.kill('SIGKILL');
        }
    } catch {
        // ignore kill race
    }
    try {
        proc.stdout?.destroy();
    } catch {
        // ignore
    }
    try {
        proc.stderr?.destroy();
    } catch {
        // ignore
    }
}

function killActiveSession(reason: string): void {
    const current = activeSession;
    if (!current) return;
    activeSession = null;
    console.info(
        `[DriveTranscodeService] Terminating active ffmpeg session ${current.id} (file=${current.fileId}, reason=${reason})`
    );
    killProcessSafely(current.process);
}

function releaseSessionIfMatch(sessionId: string): void {
    if (activeSession && activeSession.id === sessionId) {
        activeSession = null;
    }
}

function spawnFfmpegProcess(args: string[]): { proc: ChildProcess; usedNice: boolean } {
    if (process.platform !== 'win32') {
        return {
            proc: spawn('nice', ['-n', '15', 'ffmpeg', ...args], {
                stdio: ['ignore', 'pipe', 'pipe'],
            }),
            usedNice: true,
        };
    }
    return {
        proc: spawn('ffmpeg', args, {
            stdio: ['ignore', 'pipe', 'pipe'],
        }),
        usedNice: false,
    };
}

export class DriveTranscodeService {
    static getCachedProbe(fileId: string): DriveMediaProbeResult | null {
        const entry = probeCache.get(fileId);
        if (!entry) return null;
        if (Date.now() > entry.expiresAt) {
            probeCache.delete(fileId);
            return null;
        }
        return entry.result;
    }

    static async probeMedia(options: ProbeMediaOptions): Promise<DriveMediaProbeResult> {
        if (options.signal?.aborted) {
            throw createAbortError('Probe aborted before start');
        }

        const cached = this.getCachedProbe(options.fileId);
        if (cached) {
            return cached;
        }

        const args: string[] = [
            '-v',
            'quiet',
            '-print_format',
            'json',
            '-show_format',
            '-show_streams',
            '-analyzeduration',
            '3000000',
            '-probesize',
            '5000000',
            '-rw_timeout',
            '10000000',
        ];

        if (options.authToken) {
            args.push('-headers', `Authorization: Bearer ${options.authToken}\r\n`);
        }

        args.push(options.targetUrl);

        const rawJson = await new Promise<string>((resolve, reject) => {
            let settled = false;
            const stdoutChunks: Buffer[] = [];
            let stderrTail: Buffer = Buffer.alloc(0);

            const proc = spawn('ffprobe', args, {
                stdio: ['ignore', 'pipe', 'pipe'],
            });

            const cleanup = () => {
                clearTimeout(timeoutTimer);
                if (options.signal) {
                    options.signal.removeEventListener('abort', onAbort);
                }
            };

            const finishError = (err: Error) => {
                if (settled) return;
                settled = true;
                cleanup();
                killProcessSafely(proc);
                reject(err);
            };

            const onAbort = () => {
                finishError(createAbortError('ffprobe aborted by client'));
            };

            if (options.signal) {
                if (options.signal.aborted) {
                    onAbort();
                    return;
                }
                options.signal.addEventListener('abort', onAbort, { once: true });
            }

            const timeoutTimer = setTimeout(() => {
                finishError(new Error('ffprobe 시간 초과 (12초)'));
            }, FFPROBE_TIMEOUT_MS);

            proc.stdout?.on('data', (chunk: Buffer) => {
                stdoutChunks.push(chunk);
            });

            proc.stderr?.on('data', (chunk: Buffer) => {
                stderrTail = appendStderrTail(stderrTail, chunk);
            });

            proc.once('error', (err) => {
                finishError(new Error(`ffprobe 실행 실패: ${err.message}`));
            });

            proc.once('close', (code) => {
                if (settled) return;
                settled = true;
                cleanup();
                if (code !== 0) {
                    const stderrMsg = stderrTail.toString('utf8').trim();
                    reject(
                        new Error(
                            `ffprobe 종료 오류 (code=${String(code)})${stderrMsg ? `: ${stderrMsg}` : ''}`
                        )
                    );
                    return;
                }
                resolve(Buffer.concat(stdoutChunks).toString('utf8'));
            });
        });

        const parsed = parseFfprobeOutput(rawJson);
        const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
        const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');

        const name = options.metadata?.name ?? null;
        const mimeType =
            options.metadata?.mimeType ??
            (options.preflightContentType
                ? options.preflightContentType.split(';')[0].trim() || null
                : null);

        const sizeBytes =
            options.metadata?.sizeBytes ??
            parsePositiveInt(parsed.format?.size) ??
            options.preflightTotalSizeBytes ??
            null;

        const durationSec =
            parsePositiveFloat(parsed.format?.duration) ??
            parsePositiveFloat(videoStream?.duration) ??
            options.metadata?.durationSec ??
            null;

        const container = parsed.format?.format_name ?? null;
        const videoCodec = videoStream?.codec_name ?? null;
        const videoProfile = videoStream?.profile ?? null;
        const pixFmt = videoStream?.pix_fmt ?? null;
        const width = typeof videoStream?.width === 'number' ? videoStream.width : null;
        const height = typeof videoStream?.height === 'number' ? videoStream.height : null;
        const audioCodec = audioStream?.codec_name ?? null;

        const decision = decidePlaybackStrategy({
            name,
            mimeType,
            container,
            videoCodec,
            videoProfile,
            pixFmt,
            audioCodec,
        });

        const result: DriveMediaProbeResult = {
            fileId: options.fileId,
            name,
            mimeType,
            sizeBytes,
            durationSec,
            container,
            videoCodec,
            videoProfile,
            pixFmt,
            width,
            height,
            audioCodec,
            strategy: decision.strategy,
            reason: decision.reason,
        };

        setCachedProbe(options.fileId, result);
        return result;
    }

    static async spawnTranscodeStream(
        options: SpawnTranscodeOptions
    ): Promise<SpawnTranscodeResult> {
        if (options.signal?.aborted) {
            throw createAbortError('Transcode aborted before start');
        }

        // 전역 단일 세션 제한: 새 요청 시 기존 ffmpeg 프로세스를 즉시 SIGKILL 종료
        killActiveSession('replaced_by_new_session');

        const rawStart = Number.isFinite(options.startSec) && options.startSec > 0 ? options.startSec : 0;
        const clampedStartSec =
            options.durationSec !== null && options.durationSec > 0
                ? Math.min(rawStart, Math.max(0, options.durationSec - 1))
                : rawStart;

        const inputArgs: string[] = [
            '-hide_banner',
            '-loglevel',
            'error',
            '-rw_timeout',
            '10000000',
            '-reconnect',
            '1',
            '-reconnect_streamed',
            '1',
            '-reconnect_delay_max',
            '2',
            '-threads',
            '1',
        ];

        if (options.authToken) {
            inputArgs.push('-headers', `Authorization: Bearer ${options.authToken}\r\n`);
        }

        if (clampedStartSec > 0) {
            inputArgs.push('-ss', clampedStartSec.toFixed(3));
        }

        inputArgs.push('-i', options.targetUrl);

        const codecArgs: string[] =
            options.strategy === 'remux'
                ? [
                      '-map',
                      '0:v:0?',
                      '-map',
                      '0:a:0?',
                      '-sn',
                      '-dn',
                      '-c:v',
                      'copy',
                      '-c:a',
                      'aac',
                      '-ac',
                      '2',
                      '-b:a',
                      '128k',
                  ]
                : [
                      '-threads',
                      '1',
                      '-map',
                      '0:v:0?',
                      '-map',
                      '0:a:0?',
                      '-sn',
                      '-dn',
                      '-vf',
                      "scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=fast_bilinear,format=yuv420p",
                      '-c:v',
                      'libx264',
                      '-preset',
                      'ultrafast',
                      '-tune',
                      'zerolatency',
                      '-profile:v',
                      'main',
                      '-level',
                      '3.1',
                      '-b:v',
                      '2200k',
                      '-maxrate',
                      '2200k',
                      '-bufsize',
                      '4400k',
                      '-g',
                      '48',
                      '-keyint_min',
                      '48',
                      '-sc_threshold',
                      '0',
                      '-c:a',
                      'aac',
                      '-ac',
                      '2',
                      '-b:a',
                      '128k',
                  ];

        const outputArgs: string[] = [
            ...inputArgs,
            ...codecArgs,
            '-f',
            'mp4',
            '-movflags',
            'frag_keyframe+empty_moov+default_base_moof',
            '-reset_timestamps',
            '1',
            '-avoid_negative_ts',
            'make_zero',
            'pipe:1',
        ];

        const sessionId = randomUUID();

        const firstChunkResult = await new Promise<{
            proc: ChildProcess;
            firstChunk: Uint8Array;
        }>((resolve, reject) => {
            let settled = false;
            let stderrTail: Buffer = Buffer.alloc(0);
            let fallbackAttempted = false;

            const attachProcess = (proc: ChildProcess, usedNice: boolean) => {
                if (options.signal?.aborted) {
                    killProcessSafely(proc);
                    reject(createAbortError('Transcode aborted before process attach'));
                    return;
                }

                activeSession = {
                    id: sessionId,
                    process: proc,
                    fileId: options.fileId,
                    startedAt: Date.now(),
                };

                const cleanupStartupListeners = () => {
                    clearTimeout(startupTimer);
                    proc.stdout?.removeListener('data', onFirstStdoutData);
                    proc.stdout?.removeListener('end', onStdoutEndBeforeFirstByte);
                    proc.removeListener('error', onProcError);
                    proc.removeListener('close', onProcCloseBeforeFirstByte);
                    if (options.signal) {
                        options.signal.removeEventListener('abort', onStartupAbort);
                    }
                };

                const failBeforeFirstByte = (err: Error) => {
                    if (settled) return;
                    settled = true;
                    cleanupStartupListeners();
                    if (activeSession?.id === sessionId) {
                        activeSession = null;
                    }
                    killProcessSafely(proc);
                    reject(err);
                };

                const onStartupAbort = () => {
                    failBeforeFirstByte(createAbortError('Transcode aborted before first byte'));
                };

                if (options.signal) {
                    if (options.signal.aborted) {
                        onStartupAbort();
                        return;
                    }
                    options.signal.addEventListener('abort', onStartupAbort, { once: true });
                }

                const startupTimer = setTimeout(() => {
                    failBeforeFirstByte(
                        new Error('ffmpeg 첫 미디어 청크 응답 시간 초과 (25초)')
                    );
                }, FFMPEG_FIRST_BYTE_TIMEOUT_MS);

                proc.stderr?.on('data', (chunk: Buffer) => {
                    stderrTail = appendStderrTail(stderrTail, chunk);
                });

                const onFirstStdoutData = (chunk: Buffer) => {
                    if (settled) return;
                    if (!chunk || chunk.byteLength === 0) return;
                    settled = true;
                    cleanupStartupListeners();
                    proc.stdout?.pause();
                    resolve({
                        proc,
                        firstChunk: new Uint8Array(chunk),
                    });
                };

                const onStdoutEndBeforeFirstByte = () => {
                    const stderrMsg = stderrTail.toString('utf8').trim();
                    failBeforeFirstByte(
                        new Error(
                            `ffmpeg가 첫 바이트 없이 스트림을 종료했습니다.${stderrMsg ? ` (${stderrMsg})` : ''}`
                        )
                    );
                };

                const onProcError = (err: NodeJS.ErrnoException) => {
                    if (usedNice && !fallbackAttempted && err.code === 'ENOENT') {
                        if (settled || activeSession?.id !== sessionId || options.signal?.aborted) {
                            return;
                        }
                        fallbackAttempted = true;
                        cleanupStartupListeners();
                        killProcessSafely(proc);
                        const fallbackProc = spawn('ffmpeg', outputArgs, {
                            stdio: ['ignore', 'pipe', 'pipe'],
                        });
                        attachProcess(fallbackProc, false);
                        return;
                    }
                    failBeforeFirstByte(new Error(`ffmpeg 프로세스 실행 실패: ${err.message}`));
                };

                const onProcCloseBeforeFirstByte = (
                    code: number | null,
                    signal: NodeJS.Signals | null
                ) => {
                    const stderrMsg = stderrTail.toString('utf8').trim();
                    failBeforeFirstByte(
                        new Error(
                            `ffmpeg 조기 종료 (code=${String(code)}, signal=${String(signal)})${stderrMsg ? `: ${stderrMsg}` : ''}`
                        )
                    );
                };

                proc.stdout?.on('data', onFirstStdoutData);
                proc.stdout?.once('end', onStdoutEndBeforeFirstByte);
                proc.on('error', onProcError);
                proc.once('close', onProcCloseBeforeFirstByte);
            };

            const initial = spawnFfmpegProcess(outputArgs);
            attachProcess(initial.proc, initial.usedNice);
        });

        const { proc, firstChunk } = firstChunkResult;

        if (options.signal?.aborted) {
            releaseSessionIfMatch(sessionId);
            killProcessSafely(proc);
            throw createAbortError('Transcode aborted before stream start');
        }

        const isSessionTerminatedOrReplaced = () =>
            activeSession?.id !== sessionId ||
            proc.exitCode !== null ||
            proc.signalCode !== null ||
            Boolean(proc.stdout?.destroyed) ||
            Boolean(proc.stdout?.readableEnded);

        if (isSessionTerminatedOrReplaced()) {
            const canFinishCleanly =
                activeSession?.id === sessionId &&
                proc.exitCode === 0 &&
                proc.signalCode === null &&
                !proc.stdout?.destroyed;
            if (!canFinishCleanly) {
                releaseSessionIfMatch(sessionId);
                killProcessSafely(proc);
                throw new Error('ffmpeg 세션이 스트림 시작 전 종료 또는 교체되었습니다.');
            }
        }

        let streamClosed = false;
        let firstChunkEnqueued = false;
        let cleanupStreamSessionFn: (() => void) | null = null;

        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                const cleanupStreamSession = () => {
                    if (options.signal) {
                        options.signal.removeEventListener('abort', onStreamAbort);
                    }
                    releaseSessionIfMatch(sessionId);
                };
                cleanupStreamSessionFn = cleanupStreamSession;

                const closeStreamGracefully = () => {
                    if (streamClosed) return;
                    streamClosed = true;
                    cleanupStreamSession();
                    try {
                        controller.close();
                    } catch {
                        // already closed
                    }
                };

                const errorStream = (err: Error) => {
                    if (streamClosed) return;
                    streamClosed = true;
                    cleanupStreamSession();
                    killProcessSafely(proc);
                    try {
                        controller.error(err);
                    } catch {
                        // already closed
                    }
                };

                const onStreamAbort = () => {
                    if (streamClosed) return;
                    streamClosed = true;
                    cleanupStreamSession();
                    killProcessSafely(proc);
                    try {
                        controller.close();
                    } catch {
                        // already closed
                    }
                };

                if (options.signal) {
                    if (options.signal.aborted) {
                        onStreamAbort();
                        return;
                    }
                    options.signal.addEventListener('abort', onStreamAbort, { once: true });
                }

                if (isSessionTerminatedOrReplaced()) {
                    if (
                        activeSession?.id === sessionId &&
                        proc.exitCode === 0 &&
                        proc.signalCode === null &&
                        !proc.stdout?.destroyed
                    ) {
                        firstChunkEnqueued = true;
                        controller.enqueue(firstChunk);
                        closeStreamGracefully();
                        return;
                    }
                    errorStream(new Error('ffmpeg 세션이 스트림 시작 중 종료 또는 교체되었습니다.'));
                    return;
                }

                if (!firstChunkEnqueued) {
                    firstChunkEnqueued = true;
                    controller.enqueue(firstChunk);
                }

                proc.stdout?.on('data', (chunk: Buffer) => {
                    if (streamClosed) return;
                    if (chunk && chunk.byteLength > 0) {
                        try {
                            controller.enqueue(new Uint8Array(chunk));
                            if (controller.desiredSize !== null && controller.desiredSize <= 0) {
                                proc.stdout?.pause();
                            }
                        } catch {
                            streamClosed = true;
                            cleanupStreamSession();
                            killProcessSafely(proc);
                        }
                    }
                });

                proc.stdout?.once('end', () => {
                    closeStreamGracefully();
                });

                proc.stdout?.once('error', (err) => {
                    errorStream(err instanceof Error ? err : new Error('ffmpeg stdout stream error'));
                });

                proc.once('error', (err) => {
                    errorStream(err instanceof Error ? err : new Error('ffmpeg process error'));
                });

                proc.once('close', () => {
                    closeStreamGracefully();
                });

                proc.stdout?.resume();
            },
            pull() {
                if (!streamClosed) {
                    proc.stdout?.resume();
                }
            },
            cancel() {
                if (streamClosed) return;
                streamClosed = true;
                cleanupStreamSessionFn?.();
                releaseSessionIfMatch(sessionId);
                killProcessSafely(proc);
            },
        });

        return {
            stream,
            strategy: options.strategy,
            clampedStartSec,
        };
    }
}
