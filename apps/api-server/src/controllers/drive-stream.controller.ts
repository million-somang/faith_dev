import type { Context } from 'hono';
import type { SessionUser } from '../middleware/auth.js';
import { DriveAuthService } from '../services/drive-auth.service.js';
import {
    DriveTranscodeService,
    type DriveFileMetadata,
} from '../services/drive-transcode.service.js';

const FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;
const VIDEO_CHUNK_BYTES = 12 * 1024 * 1024; // 12MB

const FORWARDED_RESPONSE_HEADERS = [
    'content-type',
    'content-length',
    'content-range',
    'accept-ranges',
    'cache-control',
    'etag',
    'last-modified',
] as const;

function createAbortError(message = 'Request aborted'): Error {
    const err = new Error(message);
    err.name = 'AbortError';
    return err;
}

function isAbortError(err: unknown): boolean {
    return err instanceof Error && err.name === 'AbortError';
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
        return Promise.reject(createAbortError('Request aborted'));
    }
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(createAbortError('Request aborted'));
        };
        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

/**
 * MP4(ISOBMFF) 컨테이너 내부의 비디오 트랙 박스(`trak`) 전체를 `free` 패딩 박스로 실시간 치환합니다.
 * - `hdlr` 핸들러(`vide`)만 바꾸거나 `tkhd` 플래그만 바꾸는 것이 아니라, 비디오 `trak` 박스 자체를
 *   ISOBMFF 표준 `free` 박스로 마스킹하고 내부의 `hdlr`(`vide`), `vmhd`, 비디오 코덱(`av01`/`avc1`/`hev1`/`vp09`)까지
 *   모두 무효화하여 Android Chrome(BoxReader/FFmpegDemuxer), 삼성 인터넷, iOS Safari(CoreMedia) 모두가
 *   이 스트림에서 단 1개의 오디오 트랙(`soun`)만 발견하도록 보장합니다.
 * - 파일 전체 바이트 크기와 오디오 청크 오프셋(`stco`/`co64`)이 1바이트도 변하지 않으므로
 *   HTTP Range(206 Partial Content) 시크가 100% 그대로 동작합니다.
 */
function neutralizeMp4VideoBoxesInBuffer(chunk: Uint8Array): Uint8Array {
    let mutated: Uint8Array | null = null;
    const ensureMutable = (): Uint8Array => {
        if (!mutated) {
            mutated = new Uint8Array(chunk);
        }
        return mutated;
    };

    const len = chunk.length;

    // 1) 'hdlr' 박스 내 'vide' 핸들러를 찾아, 이를 감싸고 있는 상위 비디오 'trak' 박스 헤더를 'free' 박스로 통째로 변환
    for (let i = 0; i <= len - 16; i += 1) {
        if (
            chunk[i] === 0x68 && // 'h'
            chunk[i + 1] === 0x64 && // 'd'
            chunk[i + 2] === 0x6c && // 'l'
            chunk[i + 3] === 0x72 && // 'r'
            chunk[i + 12] === 0x76 && // 'v'
            chunk[i + 13] === 0x69 && // 'i'
            chunk[i + 14] === 0x64 && // 'd'
            chunk[i + 15] === 0x65 // 'e'
        ) {
            const buf = ensureMutable();
            // hdlr handler_type: 'vide' -> 'null'
            buf[i + 12] = 0x6e;
            buf[i + 13] = 0x75;
            buf[i + 14] = 0x6c;
            buf[i + 15] = 0x6c;

            // 역방향으로 최대 1024바이트 탐색하여 이 비디오 hdlr를 포함하는 상위 'trak' 박스 및 'tkhd' 박스를 무효화
            const searchStart = Math.max(0, i - 1024);
            for (let j = i - 4; j >= searchStart; j -= 1) {
                // 'tkhd' 발견 시 flags(오프셋 +7)의 track_enabled 비트를 0으로 해제
                if (
                    buf[j] === 0x74 && // 't'
                    buf[j + 1] === 0x6b && // 'k'
                    buf[j + 2] === 0x68 && // 'h'
                    buf[j + 3] === 0x64 && // 'd'
                    j + 8 < len
                ) {
                    buf[j + 5] = 0x00;
                    buf[j + 6] = 0x00;
                    buf[j + 7] = 0x00;
                }
                // 상위 'trak' 발견 시 박스 타입을 'free'(0x66, 0x72, 0x65, 0x65)로 변경하여 디먹서가 트랙 자체를 건너뛰게 함
                if (
                    buf[j] === 0x74 && // 't'
                    buf[j + 1] === 0x72 && // 'r'
                    buf[j + 2] === 0x61 && // 'a'
                    buf[j + 3] === 0x6b // 'k'
                ) {
                    buf[j] = 0x66; // 'f'
                    buf[j + 1] = 0x72; // 'r'
                    buf[j + 2] = 0x65; // 'e'
                    buf[j + 3] = 0x65; // 'e'
                    break;
                }
            }
        }
    }

    // 2) 'vmhd' (Video Media Header) 박스까지 'free'로 마스킹하여 혹시 모를 바이트 스니핑 차단
    for (let i = 0; i <= len - 8; i += 1) {
        if (
            chunk[i] === 0x76 && // 'v'
            chunk[i + 1] === 0x6d && // 'm'
            chunk[i + 2] === 0x68 && // 'h'
            chunk[i + 3] === 0x64 && // 'd'
            chunk[i + 4] === 0x00
        ) {
            const buf = ensureMutable();
            buf[i] = 0x66;
            buf[i + 1] = 0x72;
            buf[i + 2] = 0x65;
            buf[i + 3] = 0x65;
        }
    }

    return mutated || chunk;
}

function createAudioOnlyMp4Stream(upstreamBody: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
    const reader = upstreamBody.getReader();
    // 첫 256KB 구간은 청크 경계에 'trak' ~ 'hdlr'가 걸리지 않도록 하나로 모아서 완벽히 마스킹한 뒤 전송
    const headerChunks: Uint8Array[] = [];
    let headerBytes = 0;
    let headerFlushed = false;
    const HEADER_BUFFER_TARGET = 262144; // 256KB

    const flushHeader = (controller: ReadableStreamDefaultController<Uint8Array>) => {
        if (headerFlushed || headerChunks.length === 0) return;
        headerFlushed = true;
        const combined = new Uint8Array(headerBytes);
        let offset = 0;
        for (const c of headerChunks) {
            combined.set(c, offset);
            offset += c.byteLength;
        }
        headerChunks.length = 0;
        controller.enqueue(neutralizeMp4VideoBoxesInBuffer(combined));
    };

    return new ReadableStream<Uint8Array>({
        async pull(controller) {
            while (!headerFlushed) {
                const { done, value } = await reader.read();
                if (done) {
                    flushHeader(controller);
                    controller.close();
                    return;
                }
                if (value && value.byteLength > 0) {
                    headerChunks.push(value);
                    headerBytes += value.byteLength;
                    if (headerBytes >= HEADER_BUFFER_TARGET) {
                        flushHeader(controller);
                        return;
                    }
                }
            }

            const { done, value } = await reader.read();
            if (done) {
                controller.close();
                return;
            }
            if (value && value.byteLength > 0) {
                controller.enqueue(neutralizeMp4VideoBoxesInBuffer(value));
            }
        },
        cancel(reason) {
            return reader.cancel(reason);
        },
    });
}

async function fetchUpstreamWithRetry(
    url: string,
    headers: Headers,
    maxRetries = 2,
    signal?: AbortSignal
): Promise<Response> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        if (signal?.aborted) {
            throw createAbortError('Upstream fetch aborted');
        }
        try {
            const res = await fetch(url, {
                method: 'GET',
                headers,
                redirect: 'follow',
                signal,
            });
            if (
                (res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504) &&
                attempt < maxRetries
            ) {
                await res.body?.cancel().catch(() => {});
                await delay(250 * (attempt + 1), signal);
                continue;
            }
            return res;
        } catch (err) {
            if (isAbortError(err) || signal?.aborted) {
                throw isAbortError(err) ? err : createAbortError('Upstream fetch aborted');
            }
            lastError = err;
            if (attempt < maxRetries) {
                await delay(250 * (attempt + 1), signal);
            }
        }
    }
    throw lastError instanceof Error ? lastError : new Error('Upstream fetch failed');
}

function clampVideoRangeHeader(rangeHeader: string | undefined): string {
    if (!rangeHeader || !rangeHeader.trim()) {
        return `bytes=0-${VIDEO_CHUNK_BYTES - 1}`;
    }
    const trimmed = rangeHeader.trim();
    const match = /^bytes=(\d*)-(\d*)$/i.exec(trimmed);
    if (!match) {
        return trimmed;
    }

    const [, startStr, endStr] = match;
    if (!startStr) {
        // suffix-byte-range-spec (bytes=-500) 등은 NaN 방지 및 원본 그대로 전달
        return trimmed;
    }

    const start = Number.parseInt(startStr, 10);
    if (!Number.isSafeInteger(start) || start < 0) {
        return trimmed;
    }

    if (!endStr) {
        return `bytes=${start}-${start + VIDEO_CHUNK_BYTES - 1}`;
    }

    const end = Number.parseInt(endStr, 10);
    if (!Number.isSafeInteger(end) || end < start) {
        return trimmed;
    }

    if (end - start + 1 > VIDEO_CHUNK_BYTES) {
        return `bytes=${start}-${start + VIDEO_CHUNK_BYTES - 1}`;
    }

    return trimmed;
}

function parseContentRangeTotalSize(contentRange: string | null): number | null {
    if (!contentRange) return null;
    const match = /\/\s*(\d+)\s*$/.exec(contentRange);
    if (!match) return null;
    const parsed = Number.parseInt(match[1], 10);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

async function fetchDriveFileMetadata(
    fileId: string,
    authToken: string,
    signal?: AbortSignal
): Promise<DriveFileMetadata | null> {
    try {
        const metaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,videoMediaMetadata&supportsAllDrives=true`;
        const res = await fetch(metaUrl, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${authToken}`,
            },
            signal,
        });
        if (!res.ok) {
            await res.body?.cancel().catch(() => {});
            return null;
        }
        const raw: unknown = await res.json();
        if (typeof raw !== 'object' || raw === null) {
            return null;
        }
        const rec = raw as Record<string, unknown>;
        const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : null;
        const mimeType =
            typeof rec.mimeType === 'string' && rec.mimeType.trim() ? rec.mimeType.trim() : null;

        let sizeBytes: number | null = null;
        if (typeof rec.size === 'string' || typeof rec.size === 'number') {
            const parsedSize = Number(rec.size);
            if (Number.isSafeInteger(parsedSize) && parsedSize > 0) {
                sizeBytes = parsedSize;
            }
        }

        let durationSec: number | null = null;
        if (typeof rec.videoMediaMetadata === 'object' && rec.videoMediaMetadata !== null) {
            const vmm = rec.videoMediaMetadata as Record<string, unknown>;
            if (typeof vmm.durationMillis === 'string' || typeof vmm.durationMillis === 'number') {
                const ms = Number(vmm.durationMillis);
                if (Number.isFinite(ms) && ms > 0) {
                    durationSec = ms / 1000;
                }
            }
        }

        return {
            name,
            mimeType,
            sizeBytes,
            durationSec,
        };
    } catch (err) {
        if (isAbortError(err) || signal?.aborted) {
            throw isAbortError(err) ? err : createAbortError('Metadata fetch aborted');
        }
        return null;
    }
}

type PreflightResolution =
    | {
          ok: true;
          targetUrl: string;
          authToken?: string;
          preflightContentType: string | null;
          totalSizeBytes: number | null;
      }
    | {
          ok: false;
          response: Response;
      };

async function resolveVerifiedUpstreamTarget(
    c: Context,
    fileId: string,
    user: SessionUser | null,
    queryToken: string,
    signal?: AbortSignal
): Promise<PreflightResolution> {
    let activeToken = queryToken;
    if (user) {
        const resolvedToken = await DriveAuthService.getValidAccessToken(
            user.id,
            queryToken,
            false
        );
        if (resolvedToken) {
            activeToken = resolvedToken;
        }
    }

    const driveApiUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    const publicFallbackUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;

    const preflightHeaders = new Headers();
    preflightHeaders.set('Range', 'bytes=0-0');

    let targetUrl = publicFallbackUrl;
    let chosenToken: string | undefined;
    let preflightRes: Response;

    if (activeToken) {
        targetUrl = driveApiUrl;
        chosenToken = activeToken;
        const authHeaders = new Headers(preflightHeaders);
        authHeaders.set('Authorization', `Bearer ${activeToken}`);
        preflightRes = await fetchUpstreamWithRetry(driveApiUrl, authHeaders, 2, signal);

        if ((preflightRes.status === 401 || preflightRes.status === 403) && user) {
            const refreshedToken = await DriveAuthService.getValidAccessToken(
                user.id,
                activeToken,
                true
            );
            if (refreshedToken && refreshedToken !== activeToken) {
                const retryAuthHeaders = new Headers(preflightHeaders);
                retryAuthHeaders.set('Authorization', `Bearer ${refreshedToken}`);
                const refreshedRes = await fetchUpstreamWithRetry(
                    driveApiUrl,
                    retryAuthHeaders,
                    1,
                    signal
                );
                if (refreshedRes.ok || refreshedRes.status === 206) {
                    await preflightRes.body?.cancel().catch(() => {});
                    preflightRes = refreshedRes;
                    chosenToken = refreshedToken;
                } else {
                    await refreshedRes.body?.cancel().catch(() => {});
                }
            }
        }

        if (preflightRes.status === 401 || preflightRes.status === 403) {
            const fallbackRes = await fetchUpstreamWithRetry(
                publicFallbackUrl,
                preflightHeaders,
                1,
                signal
            );
            const fallbackContentType = (
                fallbackRes.headers.get('content-type') || ''
            ).toLowerCase();
            if (
                (fallbackRes.ok || fallbackRes.status === 206) &&
                !fallbackContentType.includes('text/html')
            ) {
                await preflightRes.body?.cancel().catch(() => {});
                preflightRes = fallbackRes;
                targetUrl = publicFallbackUrl;
                chosenToken = undefined;
            } else {
                await fallbackRes.body?.cancel().catch(() => {});
            }
        }
    } else {
        preflightRes = await fetchUpstreamWithRetry(
            publicFallbackUrl,
            preflightHeaders,
            2,
            signal
        );
    }

    const preflightContentType = preflightRes.headers.get('content-type');
    const lowerContentType = (preflightContentType || '').toLowerCase();
    const totalSizeBytes = parseContentRangeTotalSize(preflightRes.headers.get('content-range'));
    await preflightRes.body?.cancel().catch(() => {});

    if (lowerContentType.includes('text/html')) {
        return {
            ok: false,
            response: c.json(
                {
                    success: false,
                    error: {
                        code: 401,
                        message:
                            '구글 드라이브 인증 토큰이 만료되었거나 비공개 파일입니다. 다시 연동해 주세요.',
                    },
                },
                401
            ),
        };
    }

    if (!preflightRes.ok && preflightRes.status !== 206) {
        const status = preflightRes.status;
        if (status === 401 || status === 403) {
            return {
                ok: false,
                response: c.json(
                    {
                        success: false,
                        error: {
                            code: status,
                            message:
                                '구글 드라이브 접근 권한이 만료되었거나 권한이 없습니다. 다시 연동해 주세요.',
                        },
                    },
                    status as 401 | 403
                ),
            };
        }
        if (status === 404) {
            return {
                ok: false,
                response: c.json(
                    {
                        success: false,
                        error: {
                            code: 404,
                            message: '요청한 구글 드라이브 미디어 파일을 찾을 수 없습니다.',
                        },
                    },
                    404
                ),
            };
        }
        return {
            ok: false,
            response: c.json(
                {
                    success: false,
                    error: {
                        code: 502,
                        message: `구글 드라이브 스트리밍 응답 오류 (HTTP ${status})`,
                    },
                },
                502
            ),
        };
    }

    return {
        ok: true,
        targetUrl,
        authToken: chosenToken,
        preflightContentType,
        totalSizeBytes,
    };
}

export class DriveStreamController {
    /**
     * GET /api/user/drive/token
     * 저장된 구글 드라이브 토큰 상태 조회 및 만료 시 서버 자동 리프레시 수행
     */
    static async getDriveToken(c: Context): Promise<Response> {
        try {
            const user = c.get('user') as SessionUser | null;
            if (!user) {
                return c.json({ success: false, message: 'Unauthorized' }, 401);
            }
            const forceRefresh = c.req.query('refresh') === '1';
            const status = await DriveAuthService.getConnectionStatus(user.id, forceRefresh);
            return c.json({
                success: true,
                data: status,
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '구글 드라이브 토큰 조회 실패';
            return c.json({ success: false, error: { code: 500, message: msg } }, 500);
        }
    }

    /**
     * POST /api/user/drive/oauth/exchange
     * 1) Authorization Code 교환 (refresh_token 영구 발급) 또는
     * 2) 프론트에서 발급된 access_token 서버 동기화
     */
    static async exchangeOrSaveToken(c: Context): Promise<Response> {
        try {
            const user = c.get('user') as SessionUser | null;
            if (!user) {
                return c.json({ success: false, message: 'Unauthorized' }, 401);
            }

            const body = (await c.req.json()) as {
                code?: string;
                accessToken?: string;
                expiresIn?: number;
                clientId?: string;
                clientSecret?: string;
                redirectUri?: string;
            };

            if (body.code && body.code.trim()) {
                const status = await DriveAuthService.exchangeAuthCode(
                    user.id,
                    body.code.trim(),
                    body.clientId,
                    body.clientSecret,
                    body.redirectUri || 'postmessage'
                );
                return c.json({
                    success: true,
                    data: status,
                });
            }

            if (body.accessToken && body.accessToken.trim()) {
                const status = await DriveAuthService.saveDirectAccessToken(
                    user.id,
                    body.accessToken.trim(),
                    Number(body.expiresIn) || 3500,
                    body.clientId,
                    body.clientSecret
                );
                return c.json({
                    success: true,
                    data: status,
                });
            }

            return c.json(
                {
                    success: false,
                    error: { code: 400, message: '유효한 인증 코드(code) 또는 액세스 토큰이 필요합니다.' },
                },
                400
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '구글 드라이브 인증 처리 중 오류가 발생했습니다.';
            return c.json(
                {
                    success: false,
                    error: { code: 400, message: msg },
                },
                400
            );
        }
    }

    /**
     * POST /api/user/drive/config
     * Google OAuth Client ID 및 Client Secret 설정을 회원 계정에 저장
     */
    static async saveDriveConfig(c: Context): Promise<Response> {
        try {
            const user = c.get('user') as SessionUser | null;
            if (!user) {
                return c.json({ success: false, message: 'Unauthorized' }, 401);
            }

            const body = (await c.req.json()) as {
                clientId?: string;
                clientSecret?: string;
                playlist?: unknown[];
            };

            if (Array.isArray(body.playlist)) {
                await DriveAuthService.savePlaylist(user.id, JSON.stringify(body.playlist));
                if (body.clientId === undefined && body.clientSecret === undefined) {
                    const status = await DriveAuthService.getConnectionStatus(user.id);
                    return c.json({
                        success: true,
                        data: status,
                    });
                }
            }

            const status = await DriveAuthService.saveClientConfig(
                user.id,
                body.clientId || '',
                body.clientSecret
            );

            return c.json({
                success: true,
                data: status,
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '설정 저장 실패';
            return c.json({ success: false, error: { code: 500, message: msg } }, 500);
        }
    }

    /**
     * GET /api/user/drive/stream/:fileId
     * 구글 드라이브 비디오·오디오 파일을 HTML5 <video>/<audio>에서 Range(206 Partial Content) 탐색이 가능하도록 스트리밍 프록시합니다.
     * 토큰이 만료(401)된 경우 서버의 refresh_token으로 즉시 새 토큰을 자동 발급받아 끊김 없이 이어서 스트리밍합니다.
     */
    static async streamVideo(c: Context): Promise<Response> {
        const upstreamAbortController = new AbortController();
        const rawSignal = c.req.raw?.signal;
        const onClientAbort = () => {
            upstreamAbortController.abort();
        };
        if (rawSignal) {
            if (rawSignal.aborted) {
                upstreamAbortController.abort();
            } else {
                rawSignal.addEventListener('abort', onClientAbort, { once: true });
            }
        }
        const detachAbortListener = () => {
            if (rawSignal) {
                rawSignal.removeEventListener('abort', onClientAbort);
            }
        };

        try {
            const fileId = (c.req.param('fileId') || '').trim();
            if (!FILE_ID_REGEX.test(fileId)) {
                detachAbortListener();
                return c.json(
                    {
                        success: false,
                        error: {
                            code: 400,
                            message: '유효하지 않은 구글 드라이브 파일 ID입니다.',
                        },
                    },
                    400
                );
            }

            const user = c.get('user') as SessionUser | null;
            const queryToken = (c.req.query('token') || '').trim();
            const earlyModeParam = (c.req.query('mode') || '').trim().toLowerCase();

            // mode=probe: Pre-flight 인증/HTML 가드 + Drive 메타데이터 + ffprobe 실측 진단
            if (earlyModeParam === 'probe') {
                const preflight = await resolveVerifiedUpstreamTarget(
                    c,
                    fileId,
                    user,
                    queryToken,
                    upstreamAbortController.signal
                );
                if (!preflight.ok) {
                    detachAbortListener();
                    return preflight.response;
                }

                try {
                    const cached = DriveTranscodeService.getCachedProbe(fileId);
                    if (cached) {
                        detachAbortListener();
                        return c.json({
                            success: true,
                            data: cached,
                        });
                    }

                    const metadata = preflight.authToken
                        ? await fetchDriveFileMetadata(
                              fileId,
                              preflight.authToken,
                              upstreamAbortController.signal
                          )
                        : null;

                    const probeResult = await DriveTranscodeService.probeMedia({
                        fileId,
                        targetUrl: preflight.targetUrl,
                        authToken: preflight.authToken,
                        metadata,
                        preflightContentType: preflight.preflightContentType,
                        preflightTotalSizeBytes: preflight.totalSizeBytes,
                        signal: upstreamAbortController.signal,
                    });

                    detachAbortListener();
                    return c.json({
                        success: true,
                        data: probeResult,
                    });
                } catch (probeErr) {
                    detachAbortListener();
                    if (isAbortError(probeErr) || upstreamAbortController.signal.aborted) {
                        return new Response(null, { status: 499 });
                    }
                    const msg =
                        probeErr instanceof Error
                            ? probeErr.message
                            : '미디어 정보 진단(ffprobe)에 실패했습니다.';
                    return c.json(
                        {
                            success: false,
                            error: {
                                code: 502,
                                message: msg,
                            },
                        },
                        502
                    );
                }
            }

            // mode=transcode: Pre-flight 인증/HTML 가드 + 하이브리드 remux/transcode fMP4 스트리밍
            if (earlyModeParam === 'transcode') {
                const rawStart = Number.parseFloat(c.req.query('start') || '0');
                const startSec = Number.isFinite(rawStart) && rawStart > 0 ? rawStart : 0;

                const preflight = await resolveVerifiedUpstreamTarget(
                    c,
                    fileId,
                    user,
                    queryToken,
                    upstreamAbortController.signal
                );
                if (!preflight.ok) {
                    detachAbortListener();
                    return preflight.response;
                }

                try {
                    let probeResult = DriveTranscodeService.getCachedProbe(fileId);
                    if (!probeResult) {
                        const metadata = preflight.authToken
                            ? await fetchDriveFileMetadata(
                                  fileId,
                                  preflight.authToken,
                                  upstreamAbortController.signal
                              )
                            : null;
                        probeResult = await DriveTranscodeService.probeMedia({
                            fileId,
                            targetUrl: preflight.targetUrl,
                            authToken: preflight.authToken,
                            metadata,
                            preflightContentType: preflight.preflightContentType,
                            preflightTotalSizeBytes: preflight.totalSizeBytes,
                            signal: upstreamAbortController.signal,
                        });
                    }

                    const effectiveStrategy: 'remux' | 'transcode' =
                        probeResult.strategy === 'transcode' ? 'transcode' : 'remux';

                    const transcodeResult = await DriveTranscodeService.spawnTranscodeStream({
                        fileId,
                        targetUrl: preflight.targetUrl,
                        authToken: preflight.authToken,
                        strategy: effectiveStrategy,
                        startSec,
                        durationSec: probeResult.durationSec,
                        signal: upstreamAbortController.signal,
                    });

                    // 첫 바이트가 정상 수신되어 스트림을 여는 시점부터는 스트림 종료/취소 시 리스너를 해제하도록 위임
                    const transcodeReader = transcodeResult.stream.getReader();
                    const guardedStream = new ReadableStream<Uint8Array>({
                        async pull(controller) {
                            try {
                                const { done, value } = await transcodeReader.read();
                                if (done) {
                                    detachAbortListener();
                                    controller.close();
                                    return;
                                }
                                if (value && value.byteLength > 0) {
                                    controller.enqueue(value);
                                }
                            } catch (streamErr) {
                                detachAbortListener();
                                upstreamAbortController.abort();
                                controller.error(streamErr);
                            }
                        },
                        async cancel(reason) {
                            detachAbortListener();
                            upstreamAbortController.abort();
                            await transcodeReader.cancel(reason).catch(() => {});
                        },
                    });

                    return new Response(guardedStream, {
                        status: 200,
                        headers: {
                            'Content-Type': 'video/mp4',
                            'Cache-Control': 'no-store',
                            'X-Transcode-Strategy': transcodeResult.strategy,
                            'X-Transcode-Start': String(transcodeResult.clampedStartSec),
                        },
                    });
                } catch (transcodeErr) {
                    detachAbortListener();
                    if (isAbortError(transcodeErr) || upstreamAbortController.signal.aborted) {
                        return new Response(null, { status: 499 });
                    }
                    const msg =
                        transcodeErr instanceof Error
                            ? transcodeErr.message
                            : '미디어 트랜스코딩 스트림 시작에 실패했습니다.';
                    return c.json(
                        {
                            success: false,
                            error: {
                                code: 502,
                                message: msg,
                            },
                        },
                        502
                    );
                }
            }

            const rangeHeader = c.req.header('range') || c.req.header('Range');

            const upstreamHeaders = new Headers();
            if (earlyModeParam === 'audio') {
                if (rangeHeader) {
                    upstreamHeaders.set('Range', rangeHeader);
                }
            } else {
                upstreamHeaders.set('Range', clampVideoRangeHeader(rangeHeader));
            }

            // 1. 회원 DB에 저장된 최신 유효 토큰(필요 시 자동 리프레시 포함) 우선 조회
            let activeToken = queryToken;
            if (user) {
                const resolvedToken = await DriveAuthService.getValidAccessToken(
                    user.id,
                    queryToken,
                    false
                );
                if (resolvedToken) {
                    activeToken = resolvedToken;
                }
            }

            const driveApiUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
            const publicFallbackUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
            let upstreamResponse: Response;

            if (activeToken) {
                const authHeaders = new Headers(upstreamHeaders);
                authHeaders.set('Authorization', `Bearer ${activeToken}`);
                upstreamResponse = await fetchUpstreamWithRetry(
                    driveApiUrl,
                    authHeaders,
                    2,
                    upstreamAbortController.signal
                );

                // 2. 만약 토큰 만료로 401/403이 발생하면, 서버가 즉시 refresh_token으로 강제 재발급하여 그 자리에서 재시도!
                if ((upstreamResponse.status === 401 || upstreamResponse.status === 403) && user) {
                    const refreshedToken = await DriveAuthService.getValidAccessToken(
                        user.id,
                        activeToken,
                        true
                    );
                    if (refreshedToken && refreshedToken !== activeToken) {
                        const retryAuthHeaders = new Headers(upstreamHeaders);
                        retryAuthHeaders.set('Authorization', `Bearer ${refreshedToken}`);
                        const refreshedRes = await fetchUpstreamWithRetry(
                            driveApiUrl,
                            retryAuthHeaders,
                            1,
                            upstreamAbortController.signal
                        );
                        if (refreshedRes.ok || refreshedRes.status === 206) {
                            await upstreamResponse.body?.cancel().catch(() => {});
                            upstreamResponse = refreshedRes;
                        } else {
                            await refreshedRes.body?.cancel().catch(() => {});
                        }
                    }
                }

                // 3. 그래도 401/403이면 공개 공유 파일일 수 있으므로 공개 다운로드 URL로 1회 폴백 시도
                if (upstreamResponse.status === 401 || upstreamResponse.status === 403) {
                    const fallbackRes = await fetchUpstreamWithRetry(
                        publicFallbackUrl,
                        upstreamHeaders,
                        1,
                        upstreamAbortController.signal
                    );
                    const fallbackContentType = (fallbackRes.headers.get('content-type') || '').toLowerCase();
                    if ((fallbackRes.ok || fallbackRes.status === 206) && !fallbackContentType.includes('text/html')) {
                        await upstreamResponse.body?.cancel().catch(() => {});
                        upstreamResponse = fallbackRes;
                    } else {
                        await fallbackRes.body?.cancel().catch(() => {});
                    }
                }
            } else {
                upstreamResponse = await fetchUpstreamWithRetry(
                    publicFallbackUrl,
                    upstreamHeaders,
                    2,
                    upstreamAbortController.signal
                );
            }

            const upstreamContentType = (upstreamResponse.headers.get('content-type') || '').toLowerCase();

            // 구글 드라이브가 인증 필요/권한 부족으로 로그인 HTML 페이지(text/html)를 200 OK로 반환한 경우 차단
            if (upstreamContentType.includes('text/html')) {
                await upstreamResponse.body?.cancel().catch(() => {});
                detachAbortListener();
                return c.json(
                    {
                        success: false,
                        error: {
                            code: 401,
                            message: '구글 드라이브 인증 토큰이 만료되었거나 비공개 파일입니다. 다시 연동해 주세요.',
                        },
                    },
                    401
                );
            }

            if (!upstreamResponse.ok && upstreamResponse.status !== 206) {
                const status = upstreamResponse.status;
                await upstreamResponse.body?.cancel().catch(() => {});
                detachAbortListener();
                if (status === 401 || status === 403) {
                    return c.json(
                        {
                            success: false,
                            error: {
                                code: status,
                                message: '구글 드라이브 접근 권한이 만료되었거나 권한이 없습니다. 다시 연동해 주세요.',
                            },
                        },
                        status as 401 | 403
                    );
                }
                if (status === 404) {
                    return c.json(
                        {
                            success: false,
                            error: {
                                code: 404,
                                message: '요청한 구글 드라이브 미디어 파일을 찾을 수 없습니다.',
                            },
                        },
                        404
                    );
                }
                return c.json(
                    {
                        success: false,
                        error: {
                            code: 502,
                            message: `구글 드라이브 스트리밍 응답 오류 (HTTP ${status})`,
                        },
                    },
                    502
                );
            }

            const responseHeaders = new Headers();
            for (const headerName of FORWARDED_RESPONSE_HEADERS) {
                const value = upstreamResponse.headers.get(headerName);
                if (value) {
                    responseHeaders.set(headerName, value);
                }
            }

            if (!responseHeaders.has('accept-ranges')) {
                responseHeaders.set('accept-ranges', 'bytes');
            }
            if (!responseHeaders.has('cache-control')) {
                responseHeaders.set('cache-control', 'private, max-age=3600');
            }
            if (!responseHeaders.has('content-type')) {
                responseHeaders.set('content-type', 'application/octet-stream');
            }

            const modeParam = (c.req.query('mode') || '').trim().toLowerCase();
            const currentContentType = (responseHeaders.get('content-type') || '').toLowerCase();
            const isMp4Video =
                currentContentType.includes('video/mp4') ||
                currentContentType.includes('video/quicktime') ||
                currentContentType.includes('application/mp4');

            // 백그라운드 오디오 모드(mode=audio) 요청 시:
            // 1) Content-Type을 audio/mp4로 전환하고
            // 2) MP4(ISOBMFF) 컨테이너 내 비디오 트랙 핸들러('vide')를 실시간 무효화하여
            //    모바일 OS/브라우저가 화면 잠금(OnFrameHidden) 시 비디오로 오인해 강제 일시정지하는 현상을 원천 차단합니다.
            if (modeParam === 'audio' && isMp4Video && upstreamResponse.body) {
                responseHeaders.set('content-type', 'audio/mp4');
                const audioOnlyStream = createAudioOnlyMp4Stream(upstreamResponse.body);
                return new Response(audioOnlyStream, {
                    status: upstreamResponse.status,
                    headers: responseHeaders,
                });
            }

            if (!upstreamResponse.body) {
                detachAbortListener();
                return new Response(null, {
                    status: upstreamResponse.status,
                    headers: responseHeaders,
                });
            }

            const upstreamReader = upstreamResponse.body.getReader();
            const abortSafeStream = new ReadableStream<Uint8Array>({
                async pull(controller) {
                    try {
                        const { done, value } = await upstreamReader.read();
                        if (done) {
                            detachAbortListener();
                            controller.close();
                            return;
                        }
                        if (value && value.byteLength > 0) {
                            controller.enqueue(value);
                        }
                    } catch (streamErr) {
                        detachAbortListener();
                        upstreamAbortController.abort();
                        controller.error(streamErr);
                    }
                },
                async cancel(reason) {
                    detachAbortListener();
                    upstreamAbortController.abort();
                    await upstreamReader.cancel(reason).catch(() => {});
                },
            });

            return new Response(abortSafeStream, {
                status: upstreamResponse.status,
                headers: responseHeaders,
            });
        } catch (err: unknown) {
            detachAbortListener();
            if (isAbortError(err) || upstreamAbortController.signal.aborted) {
                return new Response(null, { status: 499 });
            }
            const errorMessage = err instanceof Error ? err.message : '알 수 없는 서버 오류';
            console.error('[DriveStreamController.streamVideo] Error:', errorMessage);
            return c.json(
                {
                    success: false,
                    error: {
                        code: 500,
                        message: '구글 드라이브 미디어 스트리밍 중 서버 오류가 발생했습니다.',
                    },
                },
                500
            );
        }
    }
}
