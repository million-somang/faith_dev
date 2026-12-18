import type { WhiteNoiseType } from '../types/alarm.types';
import { clampNumber } from '../utils/sanitize';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export class WhiteNoiseEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private fadeTimer: ReturnType<typeof setTimeout> | null = null;
  private currentType: WhiteNoiseType = 'none';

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

  public async start(type: WhiteNoiseType, volume = 0.35): Promise<void> {
    if (this.fadeTimer) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (type === 'none') {
      this.stopImmediate();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    this.stopImmediate();
    this.currentType = type;

    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3; // 3초 루프 버퍼
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      } else {
        data[i] = white;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = ctx.createGain();
    const safeVol = clampNumber(volume, 0.05, 1) * 0.45;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(safeVol, ctx.currentTime + 0.6);

    if (type === 'rain') {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(1100, ctx.currentTime);
      band.Q.setValueAtTime(0.7, ctx.currentTime);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.18, ctx.currentTime);
      lfoGain.gain.setValueAtTime(220, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(band.frequency);
      lfo.start();
      this.lfoOsc = lfo;

      src.connect(band);
      band.connect(gain);
    } else if (type === 'cafe') {
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(680, ctx.currentTime);
      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.setValueAtTime(360, ctx.currentTime);
      peak.gain.setValueAtTime(4.5, ctx.currentTime);

      src.connect(lowpass);
      lowpass.connect(peak);
      peak.connect(gain);
    } else {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(type === 'brown' ? 450 : 3800, ctx.currentTime);
      src.connect(filter);
      filter.connect(gain);
    }

    gain.connect(ctx.destination);
    src.start();
    this.source = src;
    this.gainNode = gain;
  }

  public setVolume(volume: number): void {
    if (!this.ctx || !this.gainNode) return;
    const safeVol = clampNumber(volume, 0.05, 1) * 0.45;
    this.gainNode.gain.setTargetAtTime(safeVol, this.ctx.currentTime, 0.08);
  }

  public stopWithFadeOut(fadeSec = 2): void {
    if (!this.ctx || !this.gainNode || this.currentType === 'none') {
      this.stopImmediate();
      return;
    }
    const now = this.ctx.currentTime;
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
    if (this.fadeTimer) clearTimeout(this.fadeTimer);
    this.fadeTimer = setTimeout(() => {
      this.stopImmediate();
    }, fadeSec * 1000 + 80);
  }

  public stopImmediate(): void {
    if (this.fadeTimer) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
    this.currentType = 'none';
    if (this.lfoOsc) {
      try {
        this.lfoOsc.stop();
        this.lfoOsc.disconnect();
      } catch {
        // ignore
      }
      this.lfoOsc = null;
    }
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // ignore
      }
      this.gainNode = null;
    }
  }

  public dispose(): void {
    this.stopImmediate();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
