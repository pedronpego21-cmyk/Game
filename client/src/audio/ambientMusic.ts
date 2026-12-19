import { getSettings, subscribeSettings } from './settings';

// Escala de Lá menor (pentatônica) + trítono para tensão
const PENTA = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
const TRITONE = 311.13;

/** Trilha ambiente de suspense, 100% sintetizada (sem arquivos): drone + pad + batida + notas esparsas. */
class AmbientMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private delay: DelayNode | null = null;
  private oscs: OscillatorNode[] = [];
  private beatTimer: number | null = null;
  private noteTimer: number | null = null;
  private running = false;
  private tension = 0;
  private muted = false;

  constructor() {
    subscribeSettings(() => this.applyVolume());
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private applyVolume(): void {
    if (!this.ctx || !this.master) return;
    const v = this.muted ? 0 : getSettings().musicVolume * 0.5;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(v, this.ctx.currentTime + 0.4);
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.applyVolume();
  }

  /** Tentativa de retomar o áudio após um gesto do usuário (políticas de autoplay). */
  public resume(): void {
    if (this.running) this.ensureCtx();
  }

  public start(): void {
    if (this.running) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.running = true;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // eco
    this.delay = ctx.createDelay(1.5);
    this.delay.delayTime.value = 0.55;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    this.delay.connect(fb);
    fb.connect(this.delay);
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.5;
    this.delay.connect(echoOut);
    echoOut.connect(this.master);

    // drone grave
    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 180;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.5;
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.master);
    for (const [f, detune] of [[55, -6], [55, 7], [82.41, 0]] as const) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(this.droneFilter);
      o.start();
      this.oscs.push(o);
    }
    // LFO lento no filtro
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain);
    lfoGain.connect(this.droneFilter.frequency);
    lfo.start();
    this.oscs.push(lfo);

    // pad (acorde menor)
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0;
    this.padGain.connect(this.master);
    for (const f of [110, 130.81, 164.81]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.connect(this.padGain);
      o.start();
      this.oscs.push(o);
    }
    const padLfo = ctx.createOscillator();
    padLfo.frequency.value = 0.09;
    const padLfoGain = ctx.createGain();
    padLfoGain.gain.value = 0.05;
    padLfo.connect(padLfoGain);
    padLfoGain.connect(this.padGain.gain);
    padLfo.start();
    this.oscs.push(padLfo);
    this.padGain.gain.value = 0.07;

    this.applyVolume();
    this.setTension(this.tension);
    this.scheduleBeat();
    this.scheduleNote();
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.beatTimer) window.clearTimeout(this.beatTimer);
    if (this.noteTimer) window.clearTimeout(this.noteTimer);
    this.beatTimer = this.noteTimer = null;
    const ctx = this.ctx;
    const master = this.master;
    const oscs = this.oscs;
    this.oscs = [];
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
      window.setTimeout(() => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // já parado
          }
        });
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      }, 1000);
    }
    this.master = null;
  }

  /** 0 = calmo, 1 = tempo acabando. */
  public setTension(t: number): void {
    this.tension = Math.min(1, Math.max(0, t));
    if (!this.ctx || !this.droneFilter || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneFilter.frequency.linearRampToValueAtTime(180 + this.tension * 520, now + 0.6);
    this.droneGain.gain.linearRampToValueAtTime(0.5 + this.tension * 0.35, now + 0.6);
  }

  private scheduleBeat(): void {
    if (!this.running) return;
    this.thump();
    const interval = 1500 - this.tension * 1050; // 1.5s → 0.45s
    this.beatTimer = window.setTimeout(() => this.scheduleBeat(), interval);
  }

  private thump(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const vol = 0.18 + this.tension * 0.5;
    for (const [off, v] of [[0, 1], [0.17, 0.65]] as const) {
      const t = ctx.currentTime + off;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 0.25);
    }
  }

  private scheduleNote(): void {
    if (!this.running) return;
    const ctx = this.ctx;
    const master = this.master;
    if (ctx && master && this.delay) {
      const dissonant = Math.random() < 0.12 + this.tension * 0.4;
      const freq = dissonant ? TRITONE * (Math.random() < 0.5 ? 1 : 2) : PENTA[Math.floor(Math.random() * PENTA.length)];
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      o.connect(g);
      g.connect(master);
      g.connect(this.delay);
      o.start(t);
      o.stop(t + 2.5);
    }
    const next = 6000 - this.tension * 4200 + Math.random() * 3000;
    this.noteTimer = window.setTimeout(() => this.scheduleNote(), next);
  }
}

export const ambientMusic = new AmbientMusic();
