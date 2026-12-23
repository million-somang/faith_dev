import { useCallback, useEffect, useRef, useState } from 'react';
import type { SimulationAudioEvent } from '../types/steelFront';
import { safeStorage } from '../utils/security';

const MUTE_STORAGE_KEY = 'vera_steel_front_muted_v1';

export interface SteelFrontAudioControls {
  readonly isMuted: boolean;
  readonly setMuted: (muted: boolean) => void;
  readonly toggleMute: () => boolean;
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

export function useSteelFrontAudio(
  initialMuted?: boolean,
  onMuteSync?: (muted: boolean) => void
): SteelFrontAudioControls {
  const ctxRef = useRef<AudioContext | null>(null);
  const lastShotAtRef = useRef<number>(0);
  const lastExplosionAtRef = useRef<number>(0);
  const [isMuted, setIsMutedState] = useState<boolean>(() => {
    if (typeof initialMuted === 'boolean') return initialMuted;
    return safeStorage.get<boolean>(MUTE_STORAGE_KEY, false);
  });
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

  const setMuted = useCallback(
    (muted: boolean) => {
      mutedRef.current = muted;
      setIsMutedState(muted);
      safeStorage.set<boolean>(MUTE_STORAGE_KEY, muted);
      onMuteSync?.(muted);
    },
    [onMuteSync]
  );

  const toggleMute = useCallback((): boolean => {
    const next = !mutedRef.current;
    setMuted(next);
    return next;
  }, [setMuted]);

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

  const playTone = useCallback(
    (
      freqStart: number,
      freqEnd: number,
      durationSec: number,
      type: OscillatorType = 'triangle',
      gainLevel = 0.12,
      delaySec = 0
    ) => {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const t = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(30, freqStart), t);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + durationSec);
        }
        gain.gain.setValueAtTime(gainLevel, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + durationSec);
      } catch {
        // Ignore audio synthesis failures
      }
    },
    [ensureContext]
  );

  const playNoiseBurst = useCallback(
    (durationSec: number, filterFreq: number, gainLevel = 0.14, delaySec = 0) => {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * durationSec));
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + delaySec);

        const gain = ctx.createGain();
        const t = ctx.currentTime + delaySec;
        gain.gain.setValueAtTime(gainLevel, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(t);
        source.stop(t + durationSec);
      } catch {
        // Ignore noise synthesis failures
      }
    },
    [ensureContext]
  );

  const playShot = useCallback(() => {
    const now = performance.now();
    if (now - lastShotAtRef.current < 85) return;
    lastShotAtRef.current = now;
    playTone(540, 210, 0.06, 'square', 0.055);
  }, [playTone]);

  const playExplosion = useCallback(() => {
    const now = performance.now();
    if (now - lastExplosionAtRef.current < 110) return;
    lastExplosionAtRef.current = now;
    playNoiseBurst(0.18, 420, 0.14);
    playTone(135, 48, 0.16, 'sawtooth', 0.09);
  }, [playNoiseBurst, playTone]);

  const playEmp = useCallback(() => {
    playTone(880, 140, 0.34, 'sine', 0.16);
    playTone(620, 95, 0.38, 'triangle', 0.12, 0.04);
    triggerHaptic([20, 30, 25]);
  }, [playTone, triggerHaptic]);

  const playAirstrike = useCallback(() => {
    playTone(460, 190, 0.22, 'sawtooth', 0.09);
    playNoiseBurst(0.28, 650, 0.16, 0.08);
    playNoiseBurst(0.26, 520, 0.14, 0.18);
    triggerHaptic([18, 25, 22]);
  }, [playNoiseBurst, playTone, triggerHaptic]);

  const playDropPod = useCallback(() => {
    playTone(640, 90, 0.2, 'triangle', 0.15);
    playNoiseBurst(0.16, 500, 0.13, 0.12);
    triggerHaptic(22);
  }, [playNoiseBurst, playTone, triggerHaptic]);

  const playUpgrade = useCallback(() => {
    playTone(440, 660, 0.09, 'triangle', 0.12, 0);
    playTone(660, 880, 0.12, 'sine', 0.13, 0.07);
    triggerHaptic(14);
  }, [playTone, triggerHaptic]);

  const playWaveStart = useCallback(() => {
    playTone(330, 440, 0.11, 'triangle', 0.12, 0);
    playTone(440, 587.33, 0.14, 'triangle', 0.12, 0.09);
    triggerHaptic(15);
  }, [playTone, triggerHaptic]);

  const playWaveClear = useCallback(() => {
    playTone(523.25, 659.25, 0.11, 'sine', 0.12, 0);
    playTone(659.25, 783.99, 0.14, 'sine', 0.13, 0.09);
    playTone(783.99, 1046.5, 0.18, 'triangle', 0.12, 0.18);
  }, [playTone]);

  const playVictory = useCallback(() => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playTone(freq, freq * 1.02, 0.22, 'triangle', 0.14, idx * 0.1);
    });
    triggerHaptic([25, 40, 35]);
  }, [playTone, triggerHaptic]);

  const playDefeat = useCallback(() => {
    playTone(330, 220, 0.22, 'sawtooth', 0.12, 0);
    playTone(220, 110, 0.35, 'sawtooth', 0.13, 0.18);
    triggerHaptic([40, 30, 50]);
  }, [playTone, triggerHaptic]);

  const playSynergy = useCallback(() => {
    playTone(587.33, 987.77, 0.14, 'sine', 0.12, 0);
    playTone(880, 1174.66, 0.12, 'triangle', 0.1, 0.05);
  }, [playTone]);

  const playBossRoar = useCallback(() => {
    playTone(150, 55, 0.42, 'sawtooth', 0.15);
    playNoiseBurst(0.32, 320, 0.14, 0.05);
    triggerHaptic([30, 30, 40]);
  }, [playNoiseBurst, playTone, triggerHaptic]);

  const playRepair = useCallback(() => {
    playTone(523.25, 783.99, 0.08, 'triangle', 0.11, 0);
    playTone(783.99, 1046.5, 0.12, 'sine', 0.12, 0.06);
    triggerHaptic(12);
  }, [playTone, triggerHaptic]);

  const playUnitDestroy = useCallback(() => {
    playNoiseBurst(0.3, 360, 0.18, 0);
    playTone(190, 52, 0.28, 'sawtooth', 0.14, 0);
    playTone(110, 42, 0.32, 'triangle', 0.11, 0.05);
    triggerHaptic([30, 20, 45]);
  }, [playNoiseBurst, playTone, triggerHaptic]);

  const playClick = useCallback(() => {
    playTone(620, 740, 0.045, 'sine', 0.08);
  }, [playTone]);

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
    ]
  );

  return {
    isMuted,
    setMuted,
    toggleMute,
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
