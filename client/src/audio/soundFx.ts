import { getSettings } from './settings';

class SoundFxEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    const level = Math.max(0.0015, gainVal * getSettings().sfxVolume);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public join(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.12, 0.08);
  }

  public phaseStart(): void {
    this.playTone(440, 0.12, 'sine', 0.12, 0);
    this.playTone(554.37, 0.14, 'sine', 0.12, 0.1);
    this.playTone(659.25, 0.22, 'sine', 0.14, 0.2);
  }

  public blackout(): void {
    this.playTone(220, 0.25, 'sawtooth', 0.12, 0);
    this.playTone(130, 0.45, 'sawtooth', 0.14, 0.18);
  }

  public plantaoBad(): void {
    this.playTone(392, 0.16, 'square', 0.1, 0);
    this.playTone(349.23, 0.16, 'square', 0.1, 0.16);
    this.playTone(261.63, 0.4, 'sawtooth', 0.12, 0.32);
  }

  public plantaoGood(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.12, 0.12);
    this.playTone(783.99, 0.25, 'triangle', 0.14, 0.24);
  }

  public cardPlayed(): void {
    this.playTone(587.33, 0.09, 'triangle', 0.12, 0);
    this.playTone(880, 0.18, 'triangle', 0.12, 0.07);
  }

  public buzzer(): void {
    this.playTone(185, 0.28, 'sawtooth', 0.13, 0);
    this.playTone(165, 0.3, 'sawtooth', 0.13, 0.22);
  }

  public victory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.25, 'triangle', 0.14, idx * 0.12);
    });
  }

  public success(): void {
    this.playTone(659.25, 0.1, 'sine', 0.1, 0);
    this.playTone(880, 0.16, 'sine', 0.12, 0.09);
  }
}

export const soundFx = new SoundFxEngine();
