/// <reference types="vite/client" />
import type { GameStatus } from '../engine/types';

export type BgmTrackId = 'interface' | 'normal' | 'boss';

export interface BgmStateInput {
  isLoading?: boolean;
  muted?: boolean;
  hidden?: boolean;
  status: GameStatus;
  bossActive: boolean;
  bossWarningTimer?: number;
  bossDefeatTimer?: number;
}

export function resolveFlightBgmTrack(input: BgmStateInput): BgmTrackId | null {
  if (input.isLoading === true || input.muted === true || input.hidden === true) {
    return null;
  }
  if (input.status === 'ready' || input.status === 'hangar') {
    return 'interface';
  }
  if (input.status !== 'playing') {
    return null;
  }
  if ((input.bossDefeatTimer ?? 0) > 0) {
    return null;
  }
  if ((input.bossWarningTimer ?? 0) > 0 || input.bossActive) {
    return 'boss';
  }
  return 'normal';
}

const BGM_TRACK_IDS: readonly BgmTrackId[] = ['interface', 'normal', 'boss'];
const BGM_TRACK_FILES: Record<BgmTrackId, string> = {
  interface: 'audio/bgm-interface.mp3',
  normal: 'audio/bgm-normal.mp3',
  boss: 'audio/bgm-boss.mp3',
};
const BGM_DEFAULT_VOLUME = 0.36;
const BGM_FADE_DURATION_MS = 350;

type ImportMetaWithEnv = ImportMeta & {
  env?: {
    BASE_URL?: string;
  };
};

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

// Web Audio API Zero-Dependency Retro Sound Synthesizer & BGM Audio Pool

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  private bgmPool: Partial<Record<BgmTrackId, HTMLAudioElement>> = {};
  private desiredTrack: BgmTrackId | null = null;
  private activeTrack: BgmTrackId | null = null;
  private fadeRafId: number | null = null;
  private fadeTimerId: ReturnType<typeof setTimeout> | null = null;
  private fadeGen = 0;
  private muteListeners: Set<(muted: boolean) => void> = new Set();
  private visibilityListenerAttached = false;
  private unlockListenersAttached = false;

  constructor() {
    try {
      const saved = localStorage.getItem('vera_flight_muted');
      if (saved !== null) {
        this.muted = saved === 'true';
      }
    } catch {
      // localStorage may fail in private mode or non-browser environments
    }
  }

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private isDocumentHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden === true;
  }

  private hasBgmPool(): boolean {
    return BGM_TRACK_IDS.some((id) => Boolean(this.bgmPool[id]));
  }

  private resolveBaseUrl(): string {
    const rawBase =
      typeof import.meta !== 'undefined' &&
      typeof (import.meta as ImportMetaWithEnv).env?.BASE_URL === 'string'
        ? (import.meta as ImportMetaWithEnv).env?.BASE_URL ?? '/app/flight/'
        : '/app/flight/';
    return rawBase.replace(/\/$/, '') + '/';
  }

  private cancelFade(): void {
    this.fadeGen += 1;
    if (this.fadeRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.fadeTimerId !== null) {
      clearTimeout(this.fadeTimerId);
      this.fadeTimerId = null;
    }
  }

  private handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;

    if (document.hidden) {
      this.cancelFade();
      for (const id of BGM_TRACK_IDS) {
        const audio = this.bgmPool[id];
        if (audio) {
          audio.volume = 0;
          if (!audio.paused) {
            audio.pause();
          }
        }
      }
      return;
    }

    if (!this.muted && this.desiredTrack !== null) {
      this.resumeDesiredTrackImmediate();
    }
  };

  private handleAutoplayUnlock = (): void => {
    this.removeAutoplayUnlockListeners();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.muted && !this.isDocumentHidden() && this.desiredTrack !== null) {
      this.resumeDesiredTrackImmediate();
    }
  };

  private armAutoplayUnlock(): void {
    if (this.unlockListenersAttached || typeof window === 'undefined') return;
    this.unlockListenersAttached = true;
    window.addEventListener('pointerdown', this.handleAutoplayUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', this.handleAutoplayUnlock, { capture: true, passive: true });
  }

  private removeAutoplayUnlockListeners(): void {
    if (!this.unlockListenersAttached || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.handleAutoplayUnlock, { capture: true });
    window.removeEventListener('keydown', this.handleAutoplayUnlock, { capture: true });
    this.unlockListenersAttached = false;
  }

  private resumeDesiredTrackImmediate(): void {
    const track = this.desiredTrack;
    if (!track || this.muted || this.isDocumentHidden()) return;
    if (!this.hasBgmPool()) {
      this.preloadBgmTracks();
    }
    const target = this.bgmPool[track];
    if (!target) return;

    this.cancelFade();
    for (const id of BGM_TRACK_IDS) {
      const audio = this.bgmPool[id];
      if (!audio) continue;
      audio.muted = false;
      if (id !== track) {
        audio.volume = 0;
        if (!audio.paused) {
          audio.pause();
        }
      }
    }

    this.activeTrack = track;
    target.muted = false;
    target.volume = BGM_DEFAULT_VOLUME;
    this.attemptPlay(target, track);
  }

  private attemptPlay(audio: HTMLAudioElement, track: BgmTrackId): void {
    try {
      const playResult = audio.play();
      if (playResult && typeof playResult.catch === 'function') {
        playResult.catch(() => {
          if (!this.muted && !this.isDocumentHidden() && this.desiredTrack === track) {
            this.armAutoplayUnlock();
          }
        });
      }
    } catch {
      if (!this.muted && !this.isDocumentHidden() && this.desiredTrack === track) {
        this.armAutoplayUnlock();
      }
    }
  }

  private runFade(
    incoming: { audio: HTMLAudioElement; targetVolume: number } | null,
    outgoing: HTMLAudioElement[]
  ): void {
    this.cancelFade();
    const gen = this.fadeGen;

    const incomingStart = incoming ? clampVolume(incoming.audio.volume) : 0;
    const outgoingStarts = outgoing.map((audio) => clampVolume(audio.volume));
    const nowFn = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const startTime = nowFn();

    const finalize = () => {
      if (gen !== this.fadeGen) return;
      this.fadeRafId = null;
      if (this.fadeTimerId !== null) {
        clearTimeout(this.fadeTimerId);
        this.fadeTimerId = null;
      }
      if (incoming) {
        incoming.audio.volume = clampVolume(incoming.targetVolume);
      }
      for (const audio of outgoing) {
        audio.volume = 0;
        if (!audio.paused) {
          audio.pause();
        }
      }
    };

    const step = () => {
      if (gen !== this.fadeGen) return;
      const elapsed = nowFn() - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / BGM_FADE_DURATION_MS));

      if (incoming) {
        incoming.audio.volume = clampVolume(
          incomingStart + (incoming.targetVolume - incomingStart) * progress
        );
      }
      for (let i = 0; i < outgoing.length; i++) {
        outgoing[i].volume = clampVolume(outgoingStarts[i] * (1 - progress));
      }

      if (progress < 1) {
        if (typeof requestAnimationFrame === 'function') {
          this.fadeRafId = requestAnimationFrame(step);
        } else {
          this.fadeTimerId = setTimeout(step, 16);
        }
      } else {
        finalize();
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      this.fadeRafId = requestAnimationFrame(step);
      this.fadeTimerId = setTimeout(finalize, BGM_FADE_DURATION_MS + 48);
    } else {
      this.fadeTimerId = setTimeout(step, 16);
    }
  }

  public preloadBgmTracks(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;

    const base = this.resolveBaseUrl();
    for (const id of BGM_TRACK_IDS) {
      if (!this.bgmPool[id]) {
        const audio = new Audio(`${base}${BGM_TRACK_FILES[id]}`);
        audio.loop = true;
        audio.preload = 'auto';
        audio.muted = this.muted;
        audio.volume = 0;
        try {
          audio.load();
        } catch {
          // ignore load errors in unsupported environments
        }
        this.bgmPool[id] = audio;
      }
    }

    if (!this.visibilityListenerAttached && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityListenerAttached = true;
    }
  }

  public setBgmTrack(track: BgmTrackId | null, options?: { resetTime?: boolean }): void {
    const prevDesired = this.desiredTrack;
    this.desiredTrack = track;

    if (track === null) {
      if (!this.hasBgmPool()) {
        this.activeTrack = null;
        return;
      }
      if (prevDesired === null && !options?.resetTime && this.activeTrack === null) {
        return;
      }

      this.cancelFade();
      this.activeTrack = null;

      if (this.muted || this.isDocumentHidden()) {
        for (const id of BGM_TRACK_IDS) {
          const audio = this.bgmPool[id];
          if (audio) {
            audio.volume = 0;
            if (!audio.paused) {
              audio.pause();
            }
          }
        }
        return;
      }

      const outgoing: HTMLAudioElement[] = [];
      for (const id of BGM_TRACK_IDS) {
        const audio = this.bgmPool[id];
        if (!audio) continue;
        if (!audio.paused || audio.volume > 0) {
          outgoing.push(audio);
        } else {
          audio.volume = 0;
        }
      }

      if (outgoing.length > 0) {
        this.runFade(null, outgoing);
      }
      return;
    }

    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return;
    }

    if (!this.hasBgmPool()) {
      this.preloadBgmTracks();
    }

    const target = this.bgmPool[track];
    if (!target) return;

    if (prevDesired === track && !options?.resetTime) {
      if (this.muted || this.isDocumentHidden()) {
        return;
      }
      if (this.activeTrack === track && !target.paused) {
        return;
      }
    }

    if (options?.resetTime === true) {
      try {
        target.currentTime = 0;
      } catch {
        // ignore seek failures before metadata loads
      }
    }

    if (this.muted || this.isDocumentHidden()) {
      this.cancelFade();
      this.activeTrack = null;
      for (const id of BGM_TRACK_IDS) {
        const audio = this.bgmPool[id];
        if (audio) {
          audio.muted = this.muted;
          audio.volume = 0;
          if (!audio.paused) {
            audio.pause();
          }
        }
      }
      return;
    }

    const prevActive = this.activeTrack;
    this.cancelFade();

    let outgoingTrackId: BgmTrackId | null =
      prevActive && prevActive !== track ? prevActive : null;

    if (outgoingTrackId === null) {
      for (const id of BGM_TRACK_IDS) {
        if (id === track) continue;
        const audio = this.bgmPool[id];
        if (audio && (!audio.paused || audio.volume > 0)) {
          outgoingTrackId = id;
          break;
        }
      }
    }

    const outgoing: HTMLAudioElement[] = [];
    for (const id of BGM_TRACK_IDS) {
      if (id === track) continue;
      const audio = this.bgmPool[id];
      if (!audio) continue;

      if (id === outgoingTrackId && (!audio.paused || audio.volume > 0)) {
        outgoing.push(audio);
      } else {
        audio.volume = 0;
        if (!audio.paused) {
          audio.pause();
        }
      }
    }

    this.activeTrack = track;
    target.muted = false;
    this.attemptPlay(target, track);
    this.runFade({ audio: target, targetVolume: BGM_DEFAULT_VOLUME }, outgoing);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem('vera_flight_muted', String(mute));
    } catch {
      // ignore
    }

    if (mute) {
      this.cancelFade();
      this.activeTrack = null;
      for (const id of BGM_TRACK_IDS) {
        const audio = this.bgmPool[id];
        if (audio) {
          audio.muted = true;
          audio.volume = 0;
          audio.pause();
        }
      }
    } else {
      this.cancelFade();
      for (const id of BGM_TRACK_IDS) {
        const audio = this.bgmPool[id];
        if (!audio) continue;
        audio.muted = false;
        if (id !== this.desiredTrack) {
          audio.volume = 0;
          if (!audio.paused) {
            audio.pause();
          }
        }
      }

      this.activeTrack = this.desiredTrack;
      if (this.desiredTrack !== null && !this.isDocumentHidden()) {
        const target = this.bgmPool[this.desiredTrack];
        if (target) {
          target.muted = false;
          target.volume = BGM_DEFAULT_VOLUME;
          this.attemptPlay(target, this.desiredTrack);
        }
      }
    }

    this.muteListeners.forEach((listener) => {
      try {
        listener(this.muted);
      } catch {
        // ignore subscriber errors
      }
    });
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public subscribeMute(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  public disposeBgm(): void {
    this.cancelFade();

    if (this.visibilityListenerAttached && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityListenerAttached = false;
    }

    this.removeAutoplayUnlockListeners();

    for (const id of BGM_TRACK_IDS) {
      const audio = this.bgmPool[id];
      if (audio) {
        try {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        } catch {
          // ignore cleanup errors
        }
      }
    }

    this.bgmPool = {};
    this.desiredTrack = null;
    this.activeTrack = null;
  }

  // 플레이어 기관총 발사음
  public playGunSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600, t);
      osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);

      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.08);
    } catch {
      // ignore audio errors
    }
  }

  // 적기/보스 피격 및 파괴 폭발음
  public playExplosionSound(scale: 'small' | 'medium' | 'boss' = 'small') {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const duration = scale === 'boss' ? 1.2 : scale === 'medium' ? 0.45 : 0.22;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const t = this.ctx.currentTime;

      if (scale === 'boss') {
        filter.frequency.setValueAtTime(800, t);
        filter.frequency.exponentialRampToValueAtTime(80, t + duration);
      } else {
        filter.frequency.setValueAtTime(1200, t);
        filter.frequency.exponentialRampToValueAtTime(150, t + duration);
      }

      const gain = this.ctx.createGain();
      const initialVol = scale === 'boss' ? 0.35 : scale === 'medium' ? 0.25 : 0.15;
      gain.gain.setValueAtTime(initialVol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(t);
      noise.stop(t + duration);
    } catch {
      // ignore audio errors
    }
  }

  // 360도 공중제비 롤 회전음 (Loop-the-loop whistle)
  public playRollSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.35);
      osc.frequency.exponentialRampToValueAtTime(400, t + 0.7);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.75);
    } catch {
      // ignore
    }
  }

  // 아이템 획득음 (Bright Arpeggio Chime)
  public playItemSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.18);
      });
    } catch {
      // ignore
    }
  }

  // 메가 폭탄 발동음 (Heavy Mega Bomb Rumble)
  public playBombSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      // 1. 저주파 럼블
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + 1.2);

      oscGain.gain.setValueAtTime(0.4, t);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);

      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.2);

      // 2. 화이트 노이즈 충격파
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.9);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.exponentialRampToValueAtTime(100, t + 0.9);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.3, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.9);
    } catch {
      // ignore
    }
  }

  // 보스 출현 사이렌 경보음
  public playBossAlertSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const stepT = t + i * 0.45;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(440, stepT);
        osc.frequency.setValueAtTime(587.33, stepT + 0.2);

        gain.gain.setValueAtTime(0.12, stepT);
        gain.gain.exponentialRampToValueAtTime(0.001, stepT + 0.42);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(stepT);
        osc.stop(stepT + 0.42);
      }
    } catch {
      // ignore
    }
  }

  // 난이도 상승 경보음 (Dramatic Danger Level Escalation)
  public playRankUpSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const notes = [330, 392, 493.88, 659.25, 880]; // E4, G4, B4, E5, A5
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + idx * 0.07;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.22);
      });
    } catch {
      // ignore
    }
  }

  public playPowerUpSound() {
    this.playRankUpSound();
  }

  // 보스 격파 & 스테이지 클리어 축하 팡파르 사운드
  public playStageClearSound() {
    if (this.muted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      // C5 - E5 - G5 - C6 - E6 - G6 승리 팡파르 아르페지오
      const notes = [
        { freq: 523.25, delay: 0, dur: 0.16 },
        { freq: 659.25, delay: 0.11, dur: 0.16 },
        { freq: 783.99, delay: 0.22, dur: 0.16 },
        { freq: 1046.5, delay: 0.34, dur: 0.28 },
        { freq: 783.99, delay: 0.54, dur: 0.14 },
        { freq: 1046.5, delay: 0.68, dur: 0.55 },
      ];
      notes.forEach(({ freq, delay, dur }) => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + dur);
      });
    } catch {
      // ignore
    }
  }
}

export const sound = new SoundEngine();
