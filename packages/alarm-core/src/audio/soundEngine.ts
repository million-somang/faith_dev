import type { BuiltinSoundId } from '../types/alarm.types';
import { clampNumber } from '../utils/sanitize';
import { getLocalAudioArrayBuffer } from './localAudioStore';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export interface RingSoundOptions {
  soundId: BuiltinSoundId;
  localAudioId: string | null;
  volume: number;
  fadeInSeconds: 0 | 15 | 30 | 60;
}

export class AlarmSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private patternTimer: ReturnType<typeof setInterval> | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private isRinging = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const win = window as WindowWithWebkitAudio;
    const AudioCtx = window.AudioContext || win.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public async unlockAndTest(
    soundId: BuiltinSoundId = 'chime_bright',
    volume = 0.75
  ): Promise<boolean> {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const safeVol = clampNumber(volume, 0.1, 1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(safeVol * 0.45, ctx.currentTime);
      gain.connect(ctx.destination);

      if (soundId === 'digital_high') {
        this.playDigitalPattern(ctx, gain, true);
      } else if (soundId === 'soft_bell') {
        this.playSoftBellPattern(ctx, gain);
      } else {
        this.playChimePattern(ctx, gain);
      }
      return true;
    } catch {
      return false;
    }
  }

  public async startRinging(options: RingSoundOptions): Promise<void> {
    this.stopRinging();
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // 사용자 인터랙션 전이면 이후 클릭 시 resume됨
      }
    }

    this.isRinging = true;
    const targetVolume = clampNumber(options.volume, 0.1, 1);
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    if (options.fadeInSeconds > 0) {
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.linearRampToValueAtTime(targetVolume, now + options.fadeInSeconds);
    } else {
      gain.gain.setValueAtTime(targetVolume, now);
    }
    gain.connect(ctx.destination);
    this.masterGain = gain;

    if (options.soundId === 'local_audio' && options.localAudioId) {
      const loaded = await this.tryStartLocalBuffer(ctx, gain, options.localAudioId);
      if (loaded) return;
    }

    if (!this.isRinging) return;

    const playOnce = () => {
      if (!this.isRinging || !this.ctx || !this.masterGain) return;
      if (options.soundId === 'digital_high') {
        this.playDigitalPattern(this.ctx, this.masterGain, false);
      } else if (options.soundId === 'soft_bell') {
        this.playSoftBellPattern(this.ctx, this.masterGain);
      } else {
        this.playChimePattern(this.ctx, this.masterGain);
      }
    };

    playOnce();
    const periodMs = options.soundId === 'digital_high' ? 1400 : 2100;
    this.patternTimer = setInterval(playOnce, periodMs);
  }

  private async tryStartLocalBuffer(
    ctx: AudioContext,
    gain: GainNode,
    localAudioId: string
  ): Promise<boolean> {
    try {
      const buf = await getLocalAudioArrayBuffer(localAudioId);
      if (!buf || !this.isRinging) return false;
      const decoded = await ctx.decodeAudioData(buf);
      if (!this.isRinging) return false;
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.loop = true;
      source.connect(gain);
      source.start();
      this.activeSource = source;
      return true;
    } catch {
      return false;
    }
  }

  private playChimePattern(ctx: AudioContext, destination: AudioNode): void {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    const baseTime = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const t = baseTime + idx * 0.14;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      noteGain.gain.setValueAtTime(0.001, t);
      noteGain.gain.exponentialRampToValueAtTime(0.38, t + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(noteGain);
      noteGain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  private playDigitalPattern(ctx: AudioContext, destination: AudioNode, single: boolean): void {
    const pulses = single ? [0, 0.16] : [0, 0.16, 0.32, 0.48];
    const baseTime = ctx.currentTime;
    pulses.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const pulseGain = ctx.createGain();
      const t = baseTime + offset;
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 987.77 : 1318.51, t);
      pulseGain.gain.setValueAtTime(0.001, t);
      pulseGain.gain.exponentialRampToValueAtTime(0.24, t + 0.015);
      pulseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(pulseGain);
      pulseGain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  private playSoftBellPattern(ctx: AudioContext, destination: AudioNode): void {
    const freqs = [440, 554.37, 659.25];
    const baseTime = ctx.currentTime;
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const t = baseTime + idx * 0.25;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      noteGain.gain.setValueAtTime(0.001, t);
      noteGain.gain.exponentialRampToValueAtTime(0.32, t + 0.05);
      noteGain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(noteGain);
      noteGain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.92);
    });
  }

  public stopRinging(): void {
    this.isRinging = false;
    if (this.patternTimer) {
      clearInterval(this.patternTimer);
      this.patternTimer = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.activeSource = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
  }

  public dispose(): void {
    this.stopRinging();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
