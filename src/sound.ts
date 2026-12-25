// Tower — WebAudio synth sound engine. No audio files, no network: every
// effect is generated at runtime from oscillators and filtered noise.
// game.ts never imports this file; App.tsx feeds it drained game events.

import type { MapId, TowerType } from './game';

export type SfxName =
  | 'shoot' | 'pop' | 'bossDown' | 'coin' | 'place' | 'upgrade' | 'sell'
  | 'waveHorn' | 'bossWarning' | 'meteor' | 'freeze' | 'goldrush'
  | 'alarm' | 'victory' | 'defeat' | 'click' | 'combo'
  | 'farmPay' | 'clang' | 'heroLevel' | 'heroDash' | 'heroNova' | 'paragon';

export interface PlayOpts {
  tower?: TowerType | 'hero';
  combo?: number;
}

const MUTE_KEY = 'tower-muted';
const MUSIC_MUTE_KEY = 'tower-music-muted';
const MUSIC_VOLUME_KEY = 'tower-music-volume';
const MAX_SHOTS_PER_SEC = 12;
// Minimum seconds between two plays of the same effect (protects phone
// speakers from machine-gun stacks of pops/coins).
const MIN_INTERVAL: Partial<Record<SfxName, number>> = {
  pop: 0.03,
  coin: 0.05,
  click: 0.03,
  combo: 0.06,
  shoot: 0.02,
  clang: 0.07,
  farmPay: 0.12,
};

// --- Generative background music ---------------------------------------------
// A tiny lookahead scheduler (40 ms tick, ~180 ms lookahead) plays a per-map
// arpeggio + bass loop from bare oscillators through a dedicated music gain,
// so music has its own mute/volume separate from sound effects. Intensity
// (set by the UI during boss waves) raises the tempo and adds sparkle notes
// and a low pulse. Nothing plays until the first user gesture unlocks audio.

interface MusicMood {
  root: number;          // Hz
  scale: number[];       // semitone offsets
  bpm: number;
  voice: 'marimba' | 'pluck' | 'bell';
  pattern: number[];     // 16 steps: scale degree, -1 = rest
  bassPattern: number[]; // 16 steps: scale degree, -1 = rest
}

const MUSIC_MOODS: Record<MapId, MusicMood> = {
  meadow: {
    root: 220, scale: [0, 2, 4, 7, 9], bpm: 88, voice: 'marimba',
    pattern: [0, -1, 2, -1, 4, -1, 2, -1, 5, -1, 4, -1, 2, -1, 1, -1],
    bassPattern: [0, -1, -1, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1, -1, -1],
  },
  canyon: {
    root: 146.83, scale: [0, 3, 5, 7, 10], bpm: 100, voice: 'pluck',
    pattern: [0, -1, 0, 2, -1, 3, -1, 2, 0, -1, 0, 2, 4, -1, 3, 2],
    bassPattern: [0, -1, -1, -1, 0, -1, -1, -1, 2, -1, -1, -1, 2, -1, -1, -1],
  },
  frost: {
    root: 164.81, scale: [0, 3, 5, 7, 10], bpm: 70, voice: 'bell',
    pattern: [0, -1, -1, -1, 2, -1, -1, -1, 4, -1, -1, -1, 3, -1, 2, -1],
    bassPattern: [0, -1, -1, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, -1],
  },
  atoll: {
    root: 196, scale: [0, 2, 4, 7, 9], bpm: 76, voice: 'marimba',
    pattern: [0, -1, 2, -1, 4, -1, 2, -1, 3, -1, 4, -1, 2, -1, 0, -1],
    bassPattern: [0, -1, -1, -1, -1, -1, -1, -1, 4, -1, -1, -1, 2, -1, -1, -1],
  },
};

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  freqEnd?: number;
  dur: number;
  gain?: number;
  attack?: number;
  delay?: number;
}

interface NoiseOpts {
  dur: number;
  gain?: number;
  filterType?: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  delay?: number;
  attack?: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private shotTimes: number[] = [];
  private lastPlayed = new Map<SfxName, number>();
  private unlockHandler: (() => void) | null = null;
  // Music engine state.
  private musicGain: GainNode | null = null;
  private musicMap: string | null = null;
  private musicOn = false;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private musicStep = 0;
  private intensity = 0.2;
  private musicMuted = false;
  private musicVolume = 0.5;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
      this.musicMuted = localStorage.getItem(MUSIC_MUTE_KEY) === '1';
      const v = parseFloat(localStorage.getItem(MUSIC_VOLUME_KEY) ?? '');
      if (Number.isFinite(v)) this.musicVolume = Math.max(0, Math.min(1, v));
    } catch {
      this.muted = false;
    }
    if (typeof window !== 'undefined') {
      // Browsers only allow audio to start from a user gesture; resume the
      // context on the first pointer/key interaction.
      const handler = () => this.unlock();
      this.unlockHandler = handler;
      window.addEventListener('pointerdown', handler);
      window.addEventListener('keydown', handler);
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const w = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 1;
      // Compressor keeps stacked effects from clipping tiny phone speakers.
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
      this.master = master;
      this.noiseBuffer = buf;
      return ctx;
    } catch {
      return null;
    }
  }

  /** Create/resume the AudioContext. Call from a user gesture. */
  unlock(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => this.tryStartMusic()).catch(() => undefined);
    } else {
      this.tryStartMusic();
    }
    const handler = this.unlockHandler;
    if (ctx.state === 'running' && handler && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', handler);
      window.removeEventListener('keydown', handler);
      this.unlockHandler = null;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      // storage unavailable (private mode) — mute still works for the session
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // --- Music controls ---------------------------------------------------------

  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMusicMuted(m: boolean): void {
    this.musicMuted = m;
    try {
      localStorage.setItem(MUSIC_MUTE_KEY, m ? '1' : '0');
    } catch {
      // storage unavailable — session-only
    }
    this.applyMusicGain();
  }

  toggleMusicMuted(): boolean {
    this.setMusicMuted(!this.musicMuted);
    return this.musicMuted;
  }

  setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(MUSIC_VOLUME_KEY, String(this.musicVolume));
    } catch {
      // storage unavailable — session-only
    }
    this.applyMusicGain();
  }

  private applyMusicGain(): void {
    if (this.musicGain && this.ctx) {
      const target = this.musicMuted ? 0 : this.musicVolume * 0.6;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  /** Queue the generative loop for a map; audible after the first gesture. */
  startMusic(mapId: string): void {
    this.musicMap = mapId;
    this.musicOn = true;
    this.tryStartMusic();
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  /** 0..1 — raises tempo and adds sparkle notes + a low pulse (boss waves). */
  setMusicIntensity(v: number): void {
    this.intensity = Math.max(0, Math.min(1, v));
  }

  private tryStartMusic(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master || !this.musicOn || this.musicTimer !== null) return;
    if (ctx.state !== 'running') return; // starts from unlock() on first gesture
    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume * 0.6;
      this.musicGain.connect(this.master);
    }
    this.nextNoteTime = ctx.currentTime + 0.08;
    this.musicStep = 0;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 40);
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicOn || !this.musicMap || !this.musicGain) return;
    if (ctx.state !== 'running') return;
    if (this.muted || this.musicMuted) {
      // Idle while muted so unmuting doesn't fire a burst of catch-up notes.
      this.nextNoteTime = ctx.currentTime + 0.05;
      return;
    }
    // Custom maps (ids not in MUSIC_MOODS) fall back to the meadow mood.
    const mood = MUSIC_MOODS[this.musicMap as MapId] ?? MUSIC_MOODS.meadow;
    const stepDur = 60 / (mood.bpm * (1 + this.intensity * 0.15)) / 4; // 16th notes
    // Resync after tab sleep or a long stall instead of catching up.
    if (this.nextNoteTime < ctx.currentTime - 0.3) this.nextNoteTime = ctx.currentTime + 0.05;
    let guard = 0;
    while (this.nextNoteTime < ctx.currentTime + 0.18 && guard++ < 8) {
      this.playMusicStep(mood, this.musicStep % 16, this.nextNoteTime);
      this.nextNoteTime += stepDur;
      this.musicStep += 1;
    }
  }

  private playMusicStep(mood: MusicMood, step: number, t0: number): void {
    const dest = this.musicGain;
    if (!dest) return;
    const deg = mood.pattern[step];
    if (deg >= 0) {
      const semi = mood.scale[deg % mood.scale.length] + 12 * Math.floor(deg / mood.scale.length);
      const f = mood.root * Math.pow(2, semi / 12);
      if (mood.voice === 'marimba') {
        this.musicNote(f, t0, 0.32, 0.1, 'sine', dest);
        this.musicNote(f * 4, t0, 0.09, 0.022, 'sine', dest); // mallet overtone
      } else if (mood.voice === 'bell') {
        this.musicNote(f, t0, 0.9, 0.075, 'sine', dest);
      } else {
        this.musicNote(f, t0, 0.22, 0.085, 'triangle', dest);
      }
      // Intensity sparkle: quiet octave ping on offbeats.
      if (this.intensity > 0.55 && step % 2 === 1) {
        this.musicNote(f * 2, t0, 0.12, 0.03 * this.intensity, 'sine', dest);
      }
    }
    const bdeg = mood.bassPattern[step];
    if (bdeg >= 0) {
      const bf = (mood.root / 2) * Math.pow(2, mood.scale[bdeg % mood.scale.length] / 12);
      this.musicNote(bf, t0, 0.5, 0.11, 'sine', dest);
    }
    // Boss-wave pulse: a low heartbeat every quarter note.
    if (this.intensity > 0.8 && step % 4 === 0) {
      this.musicNote(mood.root / 4, t0, 0.3, 0.07, 'sine', dest);
    }
  }

  private musicNote(
    freq: number, t0: number, dur: number, gain: number, type: OscillatorType, dest: GainNode,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  play(name: SfxName, opts: PlayOpts = {}): void {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.master || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // Throttles.
    if (name === 'shoot') {
      this.shotTimes = this.shotTimes.filter((t) => now - t < 1);
      if (this.shotTimes.length >= MAX_SHOTS_PER_SEC) return;
      this.shotTimes.push(now);
    }
    const minGap = MIN_INTERVAL[name];
    if (minGap !== undefined) {
      const last = this.lastPlayed.get(name) ?? -1;
      if (now - last < minGap) return;
    }
    this.lastPlayed.set(name, now);
    try {
      this.render(name, opts);
    } catch {
      // Audio must never break the game.
    }
  }

  // --- Synth primitives ------------------------------------------------------

  private tone(o: ToneOpts): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(1, o.freq), t0);
    if (o.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), t0 + o.dur);
    }
    const g = ctx.createGain();
    const peak = Math.max(0.0002, o.gain ?? 0.15);
    const attack = Math.min(o.attack ?? 0.005, o.dur * 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.05);
  }

  private noise(o: NoiseOpts): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = o.filterType ?? 'lowpass';
    filter.frequency.setValueAtTime(Math.max(20, o.freq), t0);
    if (o.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + o.dur);
    }
    filter.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    const peak = Math.max(0.0002, o.gain ?? 0.15);
    const attack = Math.min(o.attack ?? 0.005, o.dur * 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + o.dur + 0.05);
  }

  // --- Recipes ---------------------------------------------------------------

  private render(name: SfxName, opts: PlayOpts): void {
    const jitter = 0.92 + Math.random() * 0.16; // slight pitch variation
    switch (name) {
      case 'shoot':
        this.shoot(opts.tower ?? 'arrow', jitter);
        break;
      case 'pop':
        this.noise({ dur: 0.07, gain: 0.1, filterType: 'bandpass', freq: 800 * jitter, freqEnd: 300, q: 0.8 });
        this.tone({ type: 'sine', freq: 380 * jitter, freqEnd: 90, dur: 0.09, gain: 0.1 });
        break;
      case 'bossDown':
        this.tone({ type: 'sine', freq: 90, freqEnd: 28, dur: 0.7, gain: 0.4 });
        this.noise({ dur: 0.8, gain: 0.32, freq: 900, freqEnd: 60 });
        this.tone({ type: 'square', freq: 220, freqEnd: 110, dur: 0.3, gain: 0.07, delay: 0.1 });
        this.tone({ type: 'triangle', freq: 523, dur: 0.12, gain: 0.08, delay: 0.35 });
        this.tone({ type: 'triangle', freq: 784, dur: 0.25, gain: 0.08, delay: 0.47 });
        break;
      case 'coin':
        this.tone({ type: 'square', freq: 988, dur: 0.07, gain: 0.06 });
        this.tone({ type: 'square', freq: 1319, dur: 0.16, gain: 0.06, delay: 0.07 });
        break;
      case 'place':
        this.tone({ type: 'sine', freq: 160, freqEnd: 70, dur: 0.12, gain: 0.22 });
        this.noise({ dur: 0.05, gain: 0.08, freq: 800 });
        break;
      case 'upgrade':
        this.tone({ type: 'triangle', freq: 523, dur: 0.09, gain: 0.09 });
        this.tone({ type: 'triangle', freq: 659, dur: 0.09, gain: 0.09, delay: 0.07 });
        this.tone({ type: 'triangle', freq: 784, dur: 0.12, gain: 0.09, delay: 0.14 });
        this.tone({ type: 'sine', freq: 1568, dur: 0.15, gain: 0.04, delay: 0.2 });
        break;
      case 'sell':
        this.tone({ type: 'triangle', freq: 660, freqEnd: 440, dur: 0.1, gain: 0.07 });
        this.tone({ type: 'square', freq: 988, dur: 0.06, gain: 0.05, delay: 0.09 });
        this.tone({ type: 'square', freq: 1319, dur: 0.12, gain: 0.05, delay: 0.15 });
        break;
      case 'waveHorn':
        this.tone({ type: 'sawtooth', freq: 110, freqEnd: 165, dur: 0.5, gain: 0.1, attack: 0.08 });
        this.tone({ type: 'sawtooth', freq: 165, freqEnd: 220, dur: 0.45, gain: 0.08, attack: 0.06, delay: 0.18 });
        this.tone({ type: 'sine', freq: 55, dur: 0.6, gain: 0.14, attack: 0.05 });
        break;
      case 'bossWarning':
        this.tone({ type: 'square', freq: 233, dur: 0.28, gain: 0.08 });
        this.tone({ type: 'square', freq: 311, dur: 0.28, gain: 0.08, delay: 0.3 });
        this.tone({ type: 'square', freq: 233, dur: 0.28, gain: 0.08, delay: 0.6 });
        this.tone({ type: 'square', freq: 311, dur: 0.4, gain: 0.09, delay: 0.9 });
        this.tone({ type: 'sine', freq: 58, dur: 1.2, gain: 0.18, attack: 0.1 });
        break;
      case 'meteor':
        this.noise({ dur: 0.9, gain: 0.45, freq: 2400, freqEnd: 80, attack: 0.01 });
        this.tone({ type: 'sine', freq: 90, freqEnd: 28, dur: 1.0, gain: 0.4 });
        this.noise({ dur: 0.3, gain: 0.12, filterType: 'highpass', freq: 4000, freqEnd: 500, delay: 0.05 });
        break;
      case 'freeze':
        this.tone({ type: 'sine', freq: 1800, freqEnd: 2600, dur: 0.25, gain: 0.05 });
        this.tone({ type: 'sine', freq: 2400, freqEnd: 1200, dur: 0.3, gain: 0.045, delay: 0.1 });
        this.noise({ dur: 0.4, gain: 0.05, filterType: 'highpass', freq: 5000, attack: 0.05 });
        break;
      case 'goldrush':
        this.tone({ type: 'square', freq: 784, dur: 0.08, gain: 0.06 });
        this.tone({ type: 'square', freq: 988, dur: 0.08, gain: 0.06, delay: 0.06 });
        this.tone({ type: 'square', freq: 1175, dur: 0.08, gain: 0.06, delay: 0.12 });
        this.tone({ type: 'square', freq: 1568, dur: 0.22, gain: 0.07, delay: 0.18 });
        break;
      case 'alarm':
        this.tone({ type: 'square', freq: 440, dur: 0.12, gain: 0.08 });
        this.tone({ type: 'square', freq: 330, dur: 0.12, gain: 0.08, delay: 0.14 });
        this.tone({ type: 'square', freq: 440, dur: 0.16, gain: 0.09, delay: 0.28 });
        this.tone({ type: 'sine', freq: 110, dur: 0.4, gain: 0.14 });
        break;
      case 'victory':
        this.tone({ type: 'triangle', freq: 523, dur: 0.12, gain: 0.11 });
        this.tone({ type: 'triangle', freq: 659, dur: 0.12, gain: 0.11, delay: 0.12 });
        this.tone({ type: 'triangle', freq: 784, dur: 0.12, gain: 0.11, delay: 0.24 });
        this.tone({ type: 'triangle', freq: 1047, dur: 0.5, gain: 0.12, delay: 0.36 });
        this.tone({ type: 'square', freq: 262, dur: 0.12, gain: 0.05, delay: 0.36 });
        this.tone({ type: 'square', freq: 330, dur: 0.12, gain: 0.05, delay: 0.48 });
        this.tone({ type: 'square', freq: 392, dur: 0.4, gain: 0.05, delay: 0.6 });
        this.tone({ type: 'sine', freq: 131, dur: 0.9, gain: 0.12, delay: 0.36 });
        break;
      case 'defeat':
        this.tone({ type: 'sawtooth', freq: 220, freqEnd: 110, dur: 0.5, gain: 0.08 });
        this.tone({ type: 'sawtooth', freq: 185, freqEnd: 92, dur: 0.6, gain: 0.08, delay: 0.35 });
        this.tone({ type: 'sawtooth', freq: 147, freqEnd: 73, dur: 0.8, gain: 0.07, delay: 0.75 });
        this.tone({ type: 'sine', freq: 55, dur: 1.2, gain: 0.16, delay: 0.3 });
        break;
      case 'click':
        this.tone({ type: 'square', freq: 1200, freqEnd: 900, dur: 0.03, gain: 0.035 });
        break;
      case 'combo': {
        const step = Math.min(opts.combo ?? 10, 50);
        const f = Math.min(600 + step * 18, 1600);
        this.tone({ type: 'square', freq: f, freqEnd: f * 1.5, dur: 0.07, gain: 0.06 });
        this.tone({ type: 'square', freq: f * 1.5, dur: 0.1, gain: 0.05, delay: 0.06 });
        break;
      }
      case 'farmPay':
        this.tone({ type: 'square', freq: 784, dur: 0.07, gain: 0.05 });
        this.tone({ type: 'square', freq: 988, dur: 0.07, gain: 0.05, delay: 0.06 });
        this.tone({ type: 'square', freq: 1319, dur: 0.14, gain: 0.06, delay: 0.12 });
        this.tone({ type: 'triangle', freq: 1568, dur: 0.18, gain: 0.035, delay: 0.19 });
        break;
      case 'clang':
        this.noise({ dur: 0.05, gain: 0.07, filterType: 'bandpass', freq: 2600 * jitter, q: 9 });
        this.tone({ type: 'square', freq: 1900 * jitter, freqEnd: 700, dur: 0.06, gain: 0.035 });
        break;
      case 'heroLevel':
        this.tone({ type: 'triangle', freq: 523, dur: 0.09, gain: 0.08 });
        this.tone({ type: 'triangle', freq: 659, dur: 0.09, gain: 0.08, delay: 0.08 });
        this.tone({ type: 'triangle', freq: 784, dur: 0.09, gain: 0.08, delay: 0.16 });
        this.tone({ type: 'triangle', freq: 1047, dur: 0.22, gain: 0.09, delay: 0.24 });
        break;
      case 'heroDash':
        this.noise({ dur: 0.3, gain: 0.14, filterType: 'bandpass', freq: 400, freqEnd: 2600, q: 1.4 });
        this.tone({ type: 'sine', freq: 220, freqEnd: 70, dur: 0.3, gain: 0.16 });
        break;
      case 'heroNova':
        this.tone({ type: 'sine', freq: 130, freqEnd: 36, dur: 0.7, gain: 0.32 });
        this.noise({ dur: 0.7, gain: 0.24, freq: 1400, freqEnd: 90 });
        this.tone({ type: 'triangle', freq: 784, dur: 0.12, gain: 0.06, delay: 0.1 });
        this.tone({ type: 'triangle', freq: 1047, dur: 0.12, gain: 0.06, delay: 0.2 });
        this.tone({ type: 'triangle', freq: 1319, dur: 0.25, gain: 0.07, delay: 0.3 });
        break;
      case 'paragon':
        // Ascension fanfare: rising major arpeggio, shimmer tail, low swell.
        this.tone({ type: 'triangle', freq: 523, dur: 0.12, gain: 0.1 });
        this.tone({ type: 'triangle', freq: 659, dur: 0.12, gain: 0.1, delay: 0.1 });
        this.tone({ type: 'triangle', freq: 784, dur: 0.12, gain: 0.1, delay: 0.2 });
        this.tone({ type: 'triangle', freq: 1047, dur: 0.3, gain: 0.11, delay: 0.3 });
        this.tone({ type: 'sine', freq: 2093, dur: 0.5, gain: 0.035, delay: 0.34 });
        this.tone({ type: 'sine', freq: 2637, dur: 0.4, gain: 0.025, delay: 0.42 });
        this.tone({ type: 'sine', freq: 131, freqEnd: 196, dur: 0.9, gain: 0.12, attack: 0.15, delay: 0.05 });
        this.noise({ dur: 0.6, gain: 0.05, filterType: 'highpass', freq: 6000, attack: 0.2, delay: 0.3 });
        break;
    }
  }

  private shoot(tower: TowerType | 'hero', jitter: number): void {
    switch (tower) {
      case 'arrow':
        this.tone({ type: 'square', freq: 720 * jitter, freqEnd: 320, dur: 0.07, gain: 0.045 });
        this.noise({ dur: 0.04, gain: 0.03, filterType: 'highpass', freq: 2500 });
        break;
      case 'cannon':
        this.noise({ dur: 0.18, gain: 0.2, freq: 500, freqEnd: 120 });
        this.tone({ type: 'sine', freq: 140 * jitter, freqEnd: 50, dur: 0.22, gain: 0.25 });
        break;
      case 'frost':
        this.tone({ type: 'sine', freq: 1400 * jitter, freqEnd: 2100, dur: 0.09, gain: 0.05 });
        this.tone({ type: 'triangle', freq: 2100, freqEnd: 1500, dur: 0.08, gain: 0.035, delay: 0.02 });
        break;
      case 'tesla':
        this.tone({ type: 'sawtooth', freq: 300 * jitter, freqEnd: 2400, dur: 0.08, gain: 0.04 });
        this.noise({ dur: 0.06, gain: 0.06, filterType: 'highpass', freq: 3000 });
        break;
      case 'sniper':
        this.noise({ dur: 0.12, gain: 0.18, filterType: 'highpass', freq: 1500, freqEnd: 400 });
        this.tone({ type: 'square', freq: 900 * jitter, freqEnd: 180, dur: 0.1, gain: 0.06 });
        break;
      case 'alchemist':
        this.tone({ type: 'sine', freq: 260 * jitter, freqEnd: 520, dur: 0.12, gain: 0.08 });
        this.tone({ type: 'sine', freq: 520, freqEnd: 300, dur: 0.1, gain: 0.04, delay: 0.05 });
        break;
      case 'hero':
        this.tone({ type: 'sine', freq: 480 * jitter, freqEnd: 900, dur: 0.09, gain: 0.05 });
        this.noise({ dur: 0.05, gain: 0.025, filterType: 'highpass', freq: 3000 });
        break;
      case 'farm':
        break; // the farm never shoots
      case 'bard':
        break; // the bard never shoots either — its song is the music
    }
  }
}

/** Singleton engine — import and use directly. */
export const sound = new SoundEngine();
