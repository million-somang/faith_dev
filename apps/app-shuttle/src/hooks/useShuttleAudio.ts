import { useCallback, useEffect, useRef, useState } from 'react';
import { safeStorage } from '../utils/security';

const MUTE_STORAGE_KEY = 'vera_shuttle_muted';

export interface ShuttleAudioControls {
  readonly isMuted: boolean;
  readonly toggleMute: () => boolean;
  readonly playDispatch: (isLimousine?: boolean) => void;
  readonly playBoarding: (comboIndex?: number, delaySec?: number) => void;
  readonly playDepart: (delaySec?: number) => void;
  readonly playGateOpen: () => void;
  readonly playMysteryReveal: () => void;
  readonly playBump: () => void;
  readonly playWin: () => void;
  readonly playFail: () => void;
}

export function useShuttleAudio(): ShuttleAudioControls {
  const ctxRef = useRef<AudioContext | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(() =>
    safeStorage.get<boolean>(MUTE_STORAGE_KEY, false)
  );
  const mutedRef = useRef<boolean>(isMuted);
  mutedRef.current = isMuted;

  const ensureContext = useCallback((): AudioContext | null => {
    if (mutedRef.current || typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      ctxRef.current = new AudioCtor();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        const ctx = ctxRef.current;
        ctxRef.current = null;
        ctx.close().catch(() => {});
      }
    };
  }, []);

  const toggleMute = useCallback((): boolean => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setIsMuted(next);
    safeStorage.set<boolean>(MUTE_STORAGE_KEY, next);
    return next;
  }, []);

  const playTone = useCallback(
    (
      freqStart: number,
      freqEnd: number,
      durationSec: number,
      type: OscillatorType = 'triangle',
      gainLevel = 0.14,
      delaySec = 0
    ) => {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const t = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, t);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + durationSec);
        }
        gain.gain.setValueAtTime(gainLevel, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + durationSec);
      } catch {
        // ignore audio synthesis failures
      }
    },
    [ensureContext]
  );

  const playDispatch = useCallback(
    (isLimousine = false) => {
      if (isLimousine) {
        playTone(220, 440, 0.16, 'triangle', 0.16, 0);
        playTone(330, 520, 0.12, 'sine', 0.1, 0.05);
      } else {
        playTone(340, 580, 0.12, 'triangle', 0.14, 0);
      }
    },
    [playTone]
  );

  const playBoarding = useCallback(
    (comboIndex = 0, delaySec = 0) => {
      const base = 523.25 * Math.pow(1.06, Math.min(8, comboIndex));
      playTone(base, base * 1.15, 0.09, 'sine', 0.11, Math.max(0, delaySec));
    },
    [playTone]
  );

  const playDepart = useCallback(
    (delaySec = 0) => {
      const d = Math.max(0, delaySec);
      playTone(587.33, 880, 0.14, 'triangle', 0.15, d);
      playTone(880, 1046.5, 0.18, 'sine', 0.13, d + 0.07);
    },
    [playTone]
  );

  const playGateOpen = useCallback(() => {
    playTone(440, 660, 0.12, 'square', 0.08, 0);
    playTone(660, 880, 0.14, 'triangle', 0.12, 0.08);
  }, [playTone]);

  const playMysteryReveal = useCallback(() => {
    playTone(659.25, 987.77, 0.13, 'sine', 0.12, 0);
  }, [playTone]);

  const playBump = useCallback(() => {
    playTone(170, 95, 0.14, 'sawtooth', 0.1, 0);
  }, [playTone]);

  const playWin = useCallback(() => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      playTone(f, f, 0.22, 'triangle', 0.16, idx * 0.085);
    });
  }, [playTone]);

  const playFail = useCallback(() => {
    playTone(330, 220, 0.2, 'sawtooth', 0.11, 0);
    playTone(220, 140, 0.3, 'triangle', 0.12, 0.16);
  }, [playTone]);

  return {
    isMuted,
    toggleMute,
    playDispatch,
    playBoarding,
    playDepart,
    playGateOpen,
    playMysteryReveal,
    playBump,
    playWin,
    playFail,
  };
}
