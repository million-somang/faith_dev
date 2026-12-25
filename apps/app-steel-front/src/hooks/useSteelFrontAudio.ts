/// <reference types="vite/client" />
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SimulationAudioEvent } from '../types/steelFront';
import { safeStorage, sanitizeHref } from '../utils/security';

const MUTE_STORAGE_KEY = 'vera_steel_front_muted_v1';
const DEFAULT_BGM_VOLUME = 0.35;
const BGM_FADE_DURATION_MS = 350;
const PITCH_JITTER_RATIO = 0.06;

interface WebkitAudioWindow extends Window {
  readonly webkitAudioContext?: typeof AudioContext;
}

interface AudioMasterBus {
  readonly ctx: AudioContext;
  readonly masterGain: GainNode;
  readonly softFilter: BiquadFilterNode;
  readonly compressor: DynamicsCompressorNode;
}

interface AdsrEnvelope {
  readonly attackSec: number;
  readonly decaySec: number;
  readonly sustainLevel: number;
  readonly releaseSec: number;
  readonly peakGain: number;
}

interface BgmConfig {
  readonly trackUrl: string | null;
  readonly volume: number;
}

export interface SteelFrontAudioControls {
  readonly isMuted: boolean;
  readonly setMuted: (muted: boolean) => void;
  readonly toggleMute: () => boolean;
  readonly setBgmActive: (active: boolean) => void;
  readonly triggerHaptic: (pattern?: number | number[]) => void;
  readonly playShot: () => void;
  readonly playExplosion: () => void;
  readonly playEmp: () => void;
  readonly playAirstrike: () => void;
  readonly playDropPod: () => void;
  readonly playUpgrade: () => void;
  readonly playWaveStart: () => void;
  readonly playWaveClear: () => void;
  readonly playVictory: () => void;
  readonly playDefeat: () => void;
  readonly playSynergy: () => void;
  readonly playBossRoar: () => void;
  readonly playRepair: () => void;
  readonly playUnitDestroy: () => void;
  readonly playClick: () => void;
  readonly playSimulationEvent: (event: SimulationAudioEvent) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function normalizeBaseUrl(rawBase: string | undefined): string {
  const trimmed = (rawBase ?? '/').trim();
  if (!trimmed || trimmed === '/') return '';
  return trimmed.replace(/\/+$/, '');
}

function resolveBgmTrackUrl(rawTrack: unknown, normalizedBase: string): string | null {
  if (typeof rawTrack !== 'string') return null;
  const trimmed = rawTrack.trim();
  if (!trimmed) return null;

  // Reject protocol-relative URLs
  if (trimmed.startsWith('//')) return null;

  // External or explicit URI schemes: allow only validated http(s) URLs
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    const safeUrl = sanitizeHref(trimmed);
    if (!safeUrl) return null;
    if (/^https?:\/\//i.test(safeUrl)) return safeUrl;
    return null;
  }

  // Reject directory traversal segments
  const pathSegments = trimmed.split('/');
  if (pathSegments.some((segment) => segment === '..')) return null;

  if (trimmed.startsWith('/')) {
    const joined = `${normalizedBase}/${trimmed.slice(1)}`;
    return joined.replace(/\/{2,}/g, '/');
  }

  const cleanRelative = trimmed.replace(/^\.\//, '');
  if (!cleanRelative) return null;
  return `${normalizedBase}/audio/${cleanRelative}`.replace(/\/{2,}/g, '/');
}

function parseBgmConfig(rawJson: unknown, normalizedBase: string): BgmConfig {
  if (!isRecord(rawJson)) {
    return { trackUrl: null, volume: DEFAULT_BGM_VOLUME };
  }

  const rawVolume = rawJson.volume;
  const volume =
    typeof rawVolume === 'number' && Number.isFinite(rawVolume)
      ? clamp01(rawVolume)
      : DEFAULT_BGM_VOLUME;

  if (rawJson.track === null || rawJson.track === undefined) {
    return { trackUrl: null, volume };
  }

  const trackUrl = resolveBgmTrackUrl(rawJson.track, normalizedBase);
  return { trackUrl, volume };
}

function applyPitchJitter(freqHz: number, ratio = PITCH_JITTER_RATIO): number {
  const factor = 1 + (Math.random() * 2 - 1) * ratio;
  return Math.max(30, freqHz * factor);
}

export function useSteelFrontAudio(
  initialMuted?: boolean,
  onMuteSync?: (muted: boolean) => void
): SteelFrontAudioControls {
  const masterBusRef = useRef<AudioMasterBus | null>(null);
  const lastShotAtRef = useRef<number>(0);
  const lastExplosionAtRef = useRef<number>(0);

  const [isMuted, setIsMutedState] = useState<boolean>(() => {
    if (typeof initialMuted === 'boolean') return initialMuted;
    return safeStorage.get<boolean>(MUTE_STORAGE_KEY, false);
  });
  const mutedRef = useRef<boolean>(isMuted);
  mutedRef.current = isMuted;

  const bgmConfigRef = useRef<BgmConfig>({
    trackUrl: null,
    volume: DEFAULT_BGM_VOLUME,
  });
  const bgmLoadedRef = useRef<boolean>(false);
  const bgmActiveRef = useRef<boolean>(false);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRafRef = useRef<number | null>(null);
  const gestureCleanupRef = useRef<(() => void) | null>(null);
  const unmountedRef = useRef<boolean>(false);

  const cancelFade = useCallback(() => {
    if (fadeRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(fadeRafRef.current);
    }
    fadeRafRef.current = null;
  }, []);

  const clearGestureRetry = useCallback(() => {
    if (gestureCleanupRef.current) {
      gestureCleanupRef.current();
      gestureCleanupRef.current = null;
    }
  }, []);

  const fadeAudioTo = useCallback(
    (
      audio: HTMLAudioElement,
      targetVolume: number,
      durationMs: number,
      onComplete?: () => void
    ) => {
      cancelFade();
      const clampedTarget = clamp01(targetVolume);
      const startVolume = clamp01(audio.volume);

      if (durationMs <= 0 || typeof requestAnimationFrame !== 'function') {
        audio.volume = clampedTarget;
        onComplete?.();
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        if (unmountedRef.current) {
          fadeRafRef.current = null;
          return;
        }
        const elapsed = now - startTime;
        const progress = Math.min(1, Math.max(0, elapsed / durationMs));
        audio.volume = clamp01(startVolume + (clampedTarget - startVolume) * progress);

        if (progress < 1) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          fadeRafRef.current = null;
          onComplete?.();
        }
      };

      fadeRafRef.current = requestAnimationFrame(step);
    },
    [cancelFade]
  );

  const ensureBgmAudio = useCallback((trackUrl: string): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!bgmAudioRef.current) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.src = trackUrl;
      bgmAudioRef.current = el;
    }
    return bgmAudioRef.current;
  }, []);

  const syncBgmPlaybackRef = useRef<() => void>(() => {});

  const scheduleGestureRetry = useCallback(() => {
    if (gestureCleanupRef.current || typeof window === 'undefined') return;

    const handleGesture = () => {
      clearGestureRetry();
      if (!unmountedRef.current && bgmActiveRef.current && !mutedRef.current) {
        syncBgmPlaybackRef.current();
      }
    };

    window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleGesture, { capture: true, passive: true });

    gestureCleanupRef.current = () => {
      window.removeEventListener('pointerdown', handleGesture, { capture: true });
      window.removeEventListener('keydown', handleGesture, { capture: true });
    };
  }, [clearGestureRetry]);

  const syncBgmPlayback = useCallback(() => {
    if (unmountedRef.current) return;
    const { trackUrl, volume } = bgmConfigRef.current;
    if (!bgmLoadedRef.current || !trackUrl) {
      return;
    }

    const shouldPlay = bgmActiveRef.current && !mutedRef.current;
    if (shouldPlay) {
      cancelFade();
      const audio = ensureBgmAudio(trackUrl);
      if (!audio) return;

      if (audio.paused) {
        audio.muted = false;
        audio.volume = 0;
        try {
          const playResult = audio.play();
          if (playResult && typeof playResult.then === 'function') {
            playResult
              .then(() => {
                if (!unmountedRef.current && bgmActiveRef.current && !mutedRef.current) {
                  clearGestureRetry();
                  fadeAudioTo(audio, volume, BGM_FADE_DURATION_MS);
                } else {
                  audio.pause();
                }
              })
              .catch((err: unknown) => {
                if (unmountedRef.current || !bgmActiveRef.current || mutedRef.current) {
                  return;
                }
                const isNotAllowed =
                  err instanceof DOMException ? err.name === 'NotAllowedError' : true;
                if (isNotAllowed) {
                  scheduleGestureRetry();
                }
              });
          } else {
            clearGestureRetry();
            fadeAudioTo(audio, volume, BGM_FADE_DURATION_MS);
          }
        } catch {
          scheduleGestureRetry();
        }
      } else {
        clearGestureRetry();
        audio.muted = false;
        fadeAudioTo(audio, volume, BGM_FADE_DURATION_MS);
      }
    } else {
      clearGestureRetry();
      const audio = bgmAudioRef.current;
      if (!audio) {
        cancelFade();
        return;
      }
      if (mutedRef.current) {
        cancelFade();
        audio.muted = true;
        audio.volume = 0;
        if (!audio.paused) {
          audio.pause();
        }
        return;
      }
      if (audio.paused) {
        cancelFade();
        audio.volume = 0;
        return;
      }

      fadeAudioTo(audio, 0, BGM_FADE_DURATION_MS, () => {
        if (!bgmActiveRef.current || mutedRef.current) {
          audio.pause();
        }
      });
    }
  }, [cancelFade, clearGestureRetry, ensureBgmAudio, fadeAudioTo, scheduleGestureRetry]);

  syncBgmPlaybackRef.current = syncBgmPlayback;

  useEffect(() => {
    unmountedRef.current = false;
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return () => {
        unmountedRef.current = true;
      };
    }

    const controller = new AbortController();
    const base = normalizeBaseUrl(import.meta.env.BASE_URL);
    const configUrl = `${base}/audio/bgm.json`.replace(/\/{2,}/g, '/');

    fetch(configUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) return null;
        return res.json() as Promise<unknown>;
      })
      .then((rawJson) => {
        if (rawJson === null || controller.signal.aborted || unmountedRef.current) {
          return;
        }
        const parsed = parseBgmConfig(rawJson, base);
        bgmConfigRef.current = parsed;
        bgmLoadedRef.current = true;

        if (parsed.trackUrl !== null) {
          ensureBgmAudio(parsed.trackUrl);
          if (bgmActiveRef.current && !mutedRef.current) {
            syncBgmPlaybackRef.current();
          }
        }
      })
      .catch(() => {
        // Ignore abort or missing bgm.json gracefully
      });

    return () => {
      unmountedRef.current = true;
      controller.abort();
      cancelFade();
      clearGestureRetry();

      if (bgmAudioRef.current) {
        const audio = bgmAudioRef.current;
        bgmAudioRef.current = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }

      if (masterBusRef.current) {
        const bus = masterBusRef.current;
        masterBusRef.current = null;
        try {
          bus.masterGain.disconnect();
          bus.softFilter.disconnect();
          bus.compressor.disconnect();
        } catch {
          // Ignore disconnect errors during teardown
        }
        bus.ctx.close().catch(() => {});
      }
    };
  }, [cancelFade, clearGestureRetry]);

  const ensureMasterBus = useCallback((): AudioMasterBus | null => {
    if (mutedRef.current || typeof window === 'undefined') return null;

    if (!masterBusRef.current) {
      const audioWindow = window as WebkitAudioWindow;
      const AudioCtor = window.AudioContext ?? audioWindow.webkitAudioContext;
      if (!AudioCtor) return null;

      const ctx = new AudioCtor();
      const now = ctx.currentTime;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.85, now);

      const softFilter = ctx.createBiquadFilter();
      softFilter.type = 'lowpass';
      softFilter.frequency.setValueAtTime(5600, now);
      softFilter.Q.setValueAtTime(0.7, now);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, now);
      compressor.knee.setValueAtTime(16, now);
      compressor.ratio.setValueAtTime(6, now);
      compressor.attack.setValueAtTime(0.004, now);
      compressor.release.setValueAtTime(0.14, now);

      masterGain.connect(softFilter);
      softFilter.connect(compressor);
      compressor.connect(ctx.destination);

      masterBusRef.current = { ctx, masterGain, softFilter, compressor };
    }

    const bus = masterBusRef.current;
    if (bus.ctx.state === 'suspended') {
      bus.ctx.resume().catch(() => {});
    }
    return bus;
  }, []);

  const setMuted = useCallback(
    (muted: boolean) => {
      mutedRef.current = muted;
      setIsMutedState(muted);
      safeStorage.set<boolean>(MUTE_STORAGE_KEY, muted);
      onMuteSync?.(muted);
      syncBgmPlayback();
    },
    [onMuteSync, syncBgmPlayback]
  );

  const toggleMute = useCallback((): boolean => {
    const next = !mutedRef.current;
    setMuted(next);
    return next;
  }, [setMuted]);

  const setBgmActive = useCallback(
    (active: boolean) => {
      if (bgmActiveRef.current === active) return;
      bgmActiveRef.current = active;
      syncBgmPlayback();
    },
    [syncBgmPlayback]
  );

  const triggerHaptic = useCallback((pattern: number | number[] = 12) => {
    if (mutedRef.current || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibrate restrictions on desktop/iOS
      }
    }
  }, []);

  const scheduleAdsrTone = useCallback(
    (
      freqStart: number,
      freqEnd: number,
      sustainSec: number,
      waveType: 'sine' | 'triangle',
      envelope: AdsrEnvelope,
      delaySec = 0,
      pitchJitterRatio = PITCH_JITTER_RATIO,
      filterConfig?: {
        readonly type: 'lowpass' | 'bandpass';
        readonly freqStart: number;
        readonly freqEnd?: number;
        readonly q?: number;
      }
    ) => {
      const bus = ensureMasterBus();
      if (!bus) return;
      try {
        const { ctx, masterGain } = bus;
        const jitterFactor = 1 + (Math.random() * 2 - 1) * pitchJitterRatio;
        const fStart = Math.max(30, freqStart * jitterFactor);
        const fEnd = Math.max(30, freqEnd * jitterFactor);

        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const attackSec = Math.max(0.002, envelope.attackSec);
        const decaySec = Math.max(0.005, envelope.decaySec);
        const holdSec = Math.max(0, sustainSec);
        const releaseSec = Math.max(0.01, envelope.releaseSec);

        const tAttack = t0 + attackSec;
        const tDecay = tAttack + decaySec;
        const tHold = tDecay + holdSec;
        const tEnd = tHold + releaseSec;

        const peak = Math.max(0.0005, envelope.peakGain);
        const sustain = Math.max(0.0003, peak * clamp01(envelope.sustainLevel));

        const osc = ctx.createOscillator();
        osc.type = waveType;
        osc.frequency.setValueAtTime(fStart, t0);
        if (Math.abs(fEnd - fStart) > 0.5) {
          osc.frequency.exponentialRampToValueAtTime(fEnd, tEnd);
        }

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(peak, tAttack);
        gain.gain.exponentialRampToValueAtTime(sustain, tDecay);
        if (holdSec > 0) {
          gain.gain.setValueAtTime(sustain, tHold);
        }
        gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

        let voiceFilter: BiquadFilterNode | null = null;
        if (filterConfig) {
          voiceFilter = ctx.createBiquadFilter();
          voiceFilter.type = filterConfig.type;
          voiceFilter.Q.setValueAtTime(filterConfig.q ?? 0.9, t0);
          voiceFilter.frequency.setValueAtTime(Math.max(40, filterConfig.freqStart), t0);
          if (
            typeof filterConfig.freqEnd === 'number' &&
            Math.abs(filterConfig.freqEnd - filterConfig.freqStart) > 1
          ) {
            voiceFilter.frequency.exponentialRampToValueAtTime(
              Math.max(40, filterConfig.freqEnd),
              tEnd
            );
          }
          osc.connect(voiceFilter);
          voiceFilter.connect(gain);
        } else {
          osc.connect(gain);
        }

        gain.connect(masterGain);
        osc.onended = () => {
          try {
            osc.disconnect();
            voiceFilter?.disconnect();
            gain.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        };

        osc.start(t0);
        osc.stop(tEnd + 0.015);
      } catch {
        // Ignore audio synthesis failures
      }
    },
    [ensureMasterBus]
  );

  const scheduleFilteredBrassVoice = useCallback(
    (
      freqStart: number,
      freqEnd: number,
      durationSec: number,
      peakGain: number,
      filterStartHz: number,
      filterEndHz: number,
      delaySec = 0
    ) => {
      const bus = ensureMasterBus();
      if (!bus) return;
      try {
        const { ctx, masterGain } = bus;
        const fStart = applyPitchJitter(freqStart);
        const fEnd = Math.max(30, fStart * (freqEnd / Math.max(30, freqStart)));

        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const tAttack = t0 + 0.035;
        const tDecay = tAttack + 0.12;
        const tEnd = t0 + Math.max(0.18, durationSec);

        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(fStart, t0);
        osc.frequency.exponentialRampToValueAtTime(fEnd, tEnd);

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.Q.setValueAtTime(1.4, t0);
        lowpass.frequency.setValueAtTime(Math.max(60, filterStartHz), t0);
        lowpass.frequency.exponentialRampToValueAtTime(Math.max(60, filterEndHz), tEnd);

        const gain = ctx.createGain();
        const peak = Math.max(0.001, peakGain);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(peak, tAttack);
        gain.gain.exponentialRampToValueAtTime(peak * 0.62, tDecay);
        gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

        osc.connect(lowpass);
        lowpass.connect(gain);
        gain.connect(masterGain);

        osc.onended = () => {
          try {
            osc.disconnect();
            lowpass.disconnect();
            gain.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        };

        osc.start(t0);
        osc.stop(tEnd + 0.015);
      } catch {
        // Ignore filtered brass failures
      }
    },
    [ensureMasterBus]
  );

  const playNoiseBurst = useCallback(
    (
      durationSec: number,
      filterFreqStart: number,
      gainLevel = 0.12,
      delaySec = 0,
      filterType: 'lowpass' | 'bandpass' = 'lowpass',
      filterFreqEnd?: number,
      filterQ = 0.9
    ) => {
      const bus = ensureMasterBus();
      if (!bus) return;
      try {
        const { ctx, masterGain } = bus;
        const safeDuration = Math.max(0.03, durationSec);
        const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * safeDuration));
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const t0 = ctx.currentTime + Math.max(0, delaySec);
        const tAttack = t0 + Math.min(0.012, safeDuration * 0.2);
        const tEnd = t0 + safeDuration;

        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.Q.setValueAtTime(filterQ, t0);
        const fStart = applyPitchJitter(filterFreqStart, 0.04);
        filter.frequency.setValueAtTime(Math.max(50, fStart), t0);
        if (typeof filterFreqEnd === 'number' && filterFreqEnd > 0) {
          filter.frequency.exponentialRampToValueAtTime(
            Math.max(50, applyPitchJitter(filterFreqEnd, 0.04)),
            tEnd
          );
        }

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(Math.max(0.0005, gainLevel), tAttack);
        gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        source.onended = () => {
          try {
            source.disconnect();
            filter.disconnect();
            gain.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        };

        source.start(t0);
        source.stop(tEnd + 0.015);
      } catch {
        // Ignore noise synthesis failures
      }
    },
    [ensureMasterBus]
  );

  const playMarimbaNote = useCallback(
    (freqHz: number, sustainSec: number, peakGain: number, delaySec = 0) => {
      const jitterFactor = 1 + (Math.random() * 2 - 1) * PITCH_JITTER_RATIO;
      const baseFreq = freqHz * jitterFactor;

      scheduleAdsrTone(
        baseFreq,
        baseFreq * 1.003,
        sustainSec,
        'sine',
        {
          attackSec: 0.004,
          decaySec: 0.065,
          sustainLevel: 0.22,
          releaseSec: 0.09,
          peakGain,
        },
        delaySec,
        0
      );

      scheduleAdsrTone(
        baseFreq * 2,
        baseFreq * 2,
        0,
        'triangle',
        {
          attackSec: 0.003,
          decaySec: 0.038,
          sustainLevel: 0.08,
          releaseSec: 0.045,
          peakGain: peakGain * 0.36,
        },
        delaySec,
        0
      );
    },
    [scheduleAdsrTone]
  );

  const playShot = useCallback(() => {
    const now = performance.now();
    if (now - lastShotAtRef.current < 85) return;
    lastShotAtRef.current = now;

    // Upbeat punchy pop + crisp transient ping (zero square)
    scheduleAdsrTone(
      480,
      240,
      0,
      'triangle',
      {
        attackSec: 0.003,
        decaySec: 0.028,
        sustainLevel: 0.2,
        releaseSec: 0.028,
        peakGain: 0.075,
      },
      0
    );
    scheduleAdsrTone(
      1100,
      780,
      0,
      'sine',
      {
        attackSec: 0.002,
        decaySec: 0.018,
        sustainLevel: 0.1,
        releaseSec: 0.018,
        peakGain: 0.042,
      },
      0
    );
  }, [scheduleAdsrTone]);

  const playExplosion = useCallback(() => {
    const now = performance.now();
    if (now - lastExplosionAtRef.current < 110) return;
    lastExplosionAtRef.current = now;

    // Lowpass noise thump + warm pop + high crystal glass chimes
    playNoiseBurst(0.15, 480, 0.125, 0, 'lowpass', 150, 0.8);
    scheduleAdsrTone(
      190,
      58,
      0.01,
      'triangle',
      {
        attackSec: 0.004,
        decaySec: 0.055,
        sustainLevel: 0.25,
        releaseSec: 0.065,
        peakGain: 0.11,
      },
      0
    );
    scheduleAdsrTone(
      1760,
      1740,
      0,
      'sine',
      {
        attackSec: 0.002,
        decaySec: 0.045,
        sustainLevel: 0.15,
        releaseSec: 0.055,
        peakGain: 0.04,
      },
      0.012
    );
    scheduleAdsrTone(
      2637,
      2610,
      0,
      'sine',
      {
        attackSec: 0.002,
        decaySec: 0.04,
        sustainLevel: 0.12,
        releaseSec: 0.05,
        peakGain: 0.032,
      },
      0.036
    );
  }, [playNoiseBurst, scheduleAdsrTone]);

  const playEmp = useCallback(() => {
    scheduleAdsrTone(
      920,
      180,
      0.06,
      'sine',
      {
        attackSec: 0.008,
        decaySec: 0.12,
        sustainLevel: 0.35,
        releaseSec: 0.15,
        peakGain: 0.14,
      },
      0
    );
    scheduleAdsrTone(
      640,
      110,
      0.06,
      'triangle',
      {
        attackSec: 0.01,
        decaySec: 0.14,
        sustainLevel: 0.3,
        releaseSec: 0.16,
        peakGain: 0.095,
      },
      0.03
    );
    playMarimbaNote(1975.53, 0.04, 0.055, 0.02);
    triggerHaptic([20, 30, 25]);
  }, [playMarimbaNote, scheduleAdsrTone, triggerHaptic]);

  const playAirstrike = useCallback(() => {
    // Bandpass jet whoosh + two filtered pop impacts + crisp target chime
    playMarimbaNote(1318.51, 0.02, 0.06, 0);
    playNoiseBurst(0.26, 1250, 0.115, 0.02, 'bandpass', 360, 1.8);
    playNoiseBurst(0.18, 580, 0.135, 0.09, 'lowpass', 180, 0.9);
    scheduleAdsrTone(
      240,
      72,
      0.01,
      'triangle',
      {
        attackSec: 0.004,
        decaySec: 0.06,
        sustainLevel: 0.22,
        releaseSec: 0.07,
        peakGain: 0.105,
      },
      0.09
    );
    playNoiseBurst(0.18, 520, 0.12, 0.19, 'lowpass', 160, 0.9);
    scheduleAdsrTone(
      210,
      64,
      0.01,
      'triangle',
      {
        attackSec: 0.004,
        decaySec: 0.06,
        sustainLevel: 0.22,
        releaseSec: 0.07,
        peakGain: 0.095,
      },
      0.19
    );
    triggerHaptic([18, 25, 22]);
  }, [playMarimbaNote, playNoiseBurst, scheduleAdsrTone, triggerHaptic]);

  const playDropPod = useCallback(() => {
    scheduleAdsrTone(
      720,
      150,
      0.02,
      'triangle',
      {
        attackSec: 0.005,
        decaySec: 0.08,
        sustainLevel: 0.3,
        releaseSec: 0.08,
        peakGain: 0.12,
      },
      0
    );
    playNoiseBurst(0.14, 520, 0.12, 0.11, 'lowpass', 180, 0.9);
    playMarimbaNote(1046.5, 0.03, 0.085, 0.13);
    triggerHaptic(22);
  }, [playMarimbaNote, playNoiseBurst, scheduleAdsrTone, triggerHaptic]);

  const playUpgrade = useCallback(() => {
    playMarimbaNote(523.25, 0.01, 0.1, 0);
    playMarimbaNote(659.25, 0.01, 0.105, 0.055);
    playMarimbaNote(1046.5, 0.03, 0.115, 0.11);
    triggerHaptic(14);
  }, [playMarimbaNote, triggerHaptic]);

  const playWaveStart = useCallback(() => {
    playMarimbaNote(392.0, 0.015, 0.105, 0);
    playMarimbaNote(523.25, 0.015, 0.11, 0.065);
    playMarimbaNote(659.25, 0.015, 0.115, 0.13);
    playMarimbaNote(783.99, 0.04, 0.125, 0.195);
    triggerHaptic(15);
  }, [playMarimbaNote, triggerHaptic]);

  const playWaveClear = useCallback(() => {
    playMarimbaNote(523.25, 0.015, 0.105, 0);
    playMarimbaNote(659.25, 0.015, 0.11, 0.075);
    playMarimbaNote(783.99, 0.02, 0.115, 0.15);
    playMarimbaNote(1046.5, 0.05, 0.125, 0.225);
  }, [playMarimbaNote]);

  const playVictory = useCallback(() => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      playMarimbaNote(freq, idx === notes.length - 1 ? 0.09 : 0.02, 0.12, idx * 0.085);
    });
    triggerHaptic([25, 40, 35]);
  }, [playMarimbaNote, triggerHaptic]);

  const playDefeat = useCallback(() => {
    const motif = [
      { start: 349.23, end: 293.66, delay: 0 },
      { start: 261.63, end: 196.0, delay: 0.15 },
      { start: 174.61, end: 110.0, delay: 0.31 },
    ];
    motif.forEach(({ start, end, delay }, idx) => {
      scheduleAdsrTone(
        start,
        end,
        idx === motif.length - 1 ? 0.08 : 0.02,
        'triangle',
        {
          attackSec: 0.012,
          decaySec: 0.07,
          sustainLevel: 0.45,
          releaseSec: 0.12,
          peakGain: 0.115,
        },
        delay,
        0.04,
        { type: 'lowpass', freqStart: 820, freqEnd: 380, q: 0.8 }
      );
    });
    triggerHaptic([40, 30, 50]);
  }, [scheduleAdsrTone, triggerHaptic]);

  const playSynergy = useCallback(() => {
    playMarimbaNote(659.25, 0.02, 0.095, 0);
    playMarimbaNote(987.77, 0.02, 0.1, 0.045);
    playMarimbaNote(1318.51, 0.04, 0.105, 0.09);
  }, [playMarimbaNote]);

  const playBossRoar = useCallback(() => {
    // Dual detuned filtered brass horn sweep (650Hz -> 220Hz) + deep sine sub-bass
    scheduleFilteredBrassVoice(138, 62, 0.44, 0.105, 650, 220, 0);
    scheduleFilteredBrassVoice(144, 65, 0.44, 0.095, 650, 220, 0.015);
    scheduleAdsrTone(
      92,
      44,
      0.16,
      'sine',
      {
        attackSec: 0.025,
        decaySec: 0.1,
        sustainLevel: 0.65,
        releaseSec: 0.16,
        peakGain: 0.16,
      },
      0
    );
    playNoiseBurst(0.34, 340, 0.11, 0.04, 'lowpass', 140, 0.8);
    triggerHaptic([30, 30, 40]);
  }, [playNoiseBurst, scheduleAdsrTone, scheduleFilteredBrassVoice, triggerHaptic]);

  const playRepair = useCallback(() => {
    playMarimbaNote(587.33, 0.01, 0.095, 0);
    playMarimbaNote(880.0, 0.015, 0.105, 0.05);
    playMarimbaNote(1174.66, 0.03, 0.11, 0.105);
    triggerHaptic(12);
  }, [playMarimbaNote, triggerHaptic]);

  const playUnitDestroy = useCallback(() => {
    playNoiseBurst(0.22, 420, 0.135, 0, 'lowpass', 140, 0.85);
    scheduleAdsrTone(
      195,
      54,
      0.02,
      'triangle',
      {
        attackSec: 0.005,
        decaySec: 0.08,
        sustainLevel: 0.3,
        releaseSec: 0.11,
        peakGain: 0.125,
      },
      0
    );
    scheduleAdsrTone(
      1760,
      1680,
      0,
      'sine',
      {
        attackSec: 0.002,
        decaySec: 0.04,
        sustainLevel: 0.12,
        releaseSec: 0.055,
        peakGain: 0.045,
      },
      0.02
    );
    scheduleAdsrTone(
      2349,
      2210,
      0,
      'sine',
      {
        attackSec: 0.002,
        decaySec: 0.035,
        sustainLevel: 0.1,
        releaseSec: 0.05,
        peakGain: 0.038,
      },
      0.05
    );
    triggerHaptic([30, 20, 45]);
  }, [playNoiseBurst, scheduleAdsrTone, triggerHaptic]);

  const playClick = useCallback(() => {
    playMarimbaNote(680, 0, 0.085, 0);
  }, [playMarimbaNote]);

  const playSimulationEvent = useCallback(
    (event: SimulationAudioEvent) => {
      switch (event) {
        case 'shot':
          playShot();
          break;
        case 'explosion':
          playExplosion();
          break;
        case 'airstrike':
          playAirstrike();
          break;
        case 'emp':
          playEmp();
          break;
        case 'drop-pod':
          playDropPod();
          break;
        case 'synergy':
          playSynergy();
          break;
        case 'boss-roar':
          playBossRoar();
          break;
        case 'wave-start':
          playWaveStart();
          break;
        case 'wave-clear':
          playWaveClear();
          break;
        case 'victory':
          playVictory();
          break;
        case 'defeat':
          playDefeat();
          break;
        case 'repair':
          playRepair();
          break;
        case 'unit-destroy':
          playUnitDestroy();
          break;
      }
    },
    [
      playAirstrike,
      playBossRoar,
      playDefeat,
      playDropPod,
      playEmp,
      playExplosion,
      playRepair,
      playShot,
      playSynergy,
      playUnitDestroy,
      playVictory,
      playWaveClear,
      playWaveStart,
    ]
  );

  return {
    isMuted,
    setMuted,
    toggleMute,
    setBgmActive,
    triggerHaptic,
    playShot,
    playExplosion,
    playEmp,
    playAirstrike,
    playDropPod,
    playUpgrade,
    playWaveStart,
    playWaveClear,
    playVictory,
    playDefeat,
    playSynergy,
    playBossRoar,
    playRepair,
    playUnitDestroy,
    playClick,
    playSimulationEvent,
  };
}
