// All sound is made here with WebAudio: gentle procedural music per region, cute sounds (squeaks, boops, pops, a merge
// chime, a stampede that climbs in pitch), and soft ambience. Three separate buses (music, sound effects, ambience),
// optional mono. Nothing in the game is conveyed by sound alone; it is fully playable muted.

type Theme = 'meadow' | 'bamboo' | 'pinewood' | 'village' | 'title';

const SCALES: Record<Theme, { root: number; steps: number[]; bpm: number; chords: number[][]; wave: OscillatorType }> = {
  // pentatonic-ish, warm
  meadow: { root: 60, steps: [0, 2, 4, 7, 9], bpm: 84, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], wave: 'triangle' },
  bamboo: { root: 62, steps: [0, 3, 5, 7, 10], bpm: 74, chords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]], wave: 'sine' },
  pinewood: { root: 57, steps: [0, 2, 3, 7, 9], bpm: 70, chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], wave: 'sine' },
  village: { root: 65, steps: [0, 2, 4, 7, 9], bpm: 78, chords: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]], wave: 'triangle' },
  title: { root: 64, steps: [0, 2, 4, 7, 9], bpm: 72, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [2, 7, 11]], wave: 'triangle' },
};

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private theme: Theme | null = null;
  private timer = 0;
  private nextBeat = 0;
  private beat = 0;
  private ambNodes: AudioNode[] = [];
  private ambKind = '';
  private last = new Map<string, number>();
  vol = { music: 0.45, sfx: 0.6, ambience: 0.35 };
  mono = false;
  enabled = true;

  /** browsers start audio on the first tap or key */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'playback' });
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(c.destination);
    this.music = c.createGain();
    this.sfx = c.createGain();
    this.amb = c.createGain();
    for (const g of [this.music, this.sfx, this.amb]) g.connect(this.master);
    const len = c.sampleRate;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
    if (this.theme) {
      const t = this.theme;
      this.theme = null;
      this.playMusic(t);
    }
    if (this.ambKind) {
      const a = this.ambKind;
      this.ambKind = '';
      this.ambience(a);
    }
  }

  apply(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // squared curve: the low end of each slider is properly quiet
    this.music.gain.setTargetAtTime(this.vol.music * this.vol.music * 0.5, now, 0.2);
    this.sfx.gain.setTargetAtTime(this.vol.sfx * this.vol.sfx * 0.9, now, 0.05);
    this.amb.gain.setTargetAtTime(this.vol.ambience * this.vol.ambience * 0.6, now, 0.3);
    try {
      this.ctx.destination.channelCount = this.mono ? 1 : Math.min(2, this.ctx.destination.maxChannelCount);
      this.ctx.destination.channelInterpretation = 'speakers';
    } catch {
      /* some browsers fix the channel count */
    }
  }

  suspend(): void {
    void this.ctx?.suspend();
  }
  resume(): void {
    if (this.ctx && this.enabled) void this.ctx.resume();
  }

  // ------------------------------------------------------------------------------------------------ sfx

  private env(g: GainNode, t: number, a: number, peak: number, d: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak = 0.3, delay = 0, filter?: number, bus?: GainNode): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    this.env(g, t, Math.min(0.012, dur / 4), peak, dur);
    let node: AudioNode = o;
    if (filter) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      o.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(bus ?? this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, freq: number, q: number, peak = 0.2, delay = 0, type: BiquadFilterType = 'bandpass', bus?: GainNode): void {
    const c = this.ctx;
    if (!c || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    this.env(g, t, 0.005, peak, dur);
    s.connect(f);
    f.connect(g);
    g.connect(bus ?? this.sfx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  /** rate limit: at most one of a kind per gap seconds */
  private ok(kind: string, gap: number): boolean {
    const c = this.ctx;
    if (!c || this.vol.sfx <= 0.001) return false;
    const now = c.currentTime;
    if (now - (this.last.get(kind) ?? -9) < gap) return false;
    this.last.set(kind, now);
    return true;
  }

  play(kind: string, n = 0): void {
    if (!this.ctx || !this.enabled) return;
    const r = 1 + (Math.random() - 0.5) * 0.08;
    switch (kind) {
      case 'tap':
        if (this.ok(kind, 0.03)) this.tone('sine', 900 * r, 700, 0.05, 0.08);
        break;
      case 'squeak':
        if (this.ok(kind, 0.05)) this.tone('sine', 1100 * r, 1700 * r, 0.09, 0.14);
        break;
      case 'boop':
        if (this.ok(kind, 0.05)) this.tone('triangle', 520 * r, 360, 0.11, 0.18);
        break;
      case 'pop':
        if (this.ok(kind, 0.04)) {
          this.tone('sine', 700 * r, 300, 0.07, 0.18);
          this.noise(0.04, 2500, 2, 0.06);
        }
        break;
      case 'merge':
        if (this.ok(kind, 0.08)) {
          const base = 72 + Math.min(n, 8);
          [0, 4, 7, 12].forEach((s, i) => this.tone('triangle', mtof(base + s), mtof(base + s), 0.16, 0.12, i * 0.05));
        }
        break;
      case 'arrive':
        if (this.ok(kind, 0.06)) {
          this.tone('sine', 400 * r, 900 * r, 0.07, 0.1);
          this.tone('triangle', 300, 220, 0.08, 0.1, 0.07);
        }
        break;
      case 'bonk':
        if (this.ok(kind, 0.08)) this.tone('square', 260 * r, 140, 0.06, 0.06, 0, 1200);
        break;
      case 'bark':
        if (this.ok(kind, 0.12)) {
          this.tone('square', 520 * r, 300, 0.09, 0.08, 0, 1800);
          this.noise(0.06, 900, 1.2, 0.05);
        }
        break;
      case 'throw':
        if (this.ok(kind, 0.06)) this.noise(0.12, 1600, 0.8, 0.05);
        break;
      case 'splat':
        if (this.ok(kind, 0.06)) this.noise(0.08, 500, 0.9, 0.08, 0.02, 'lowpass');
        break;
      case 'boing':
        if (this.ok(kind, 0.1)) this.tone('sine', 300 * r, 900, 0.15, 0.12);
        break;
      case 'aww':
        if (this.ok(kind, 0.15)) {
          this.tone('sine', 880 * r, 620, 0.35, 0.07);
          this.tone('sine', 1320 * r, 930, 0.3, 0.03);
        }
        break;
      case 'yelp':
        if (this.ok(kind, 0.06)) this.tone('sawtooth', 680 * r, 320, 0.14, 0.05, 0, 2200);
        break;
      case 'bump': {
        // the stampede climbs in pitch with every link
        if (!this.ok(`bump${n}`, 0.04)) break;
        const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        const m = 67 + steps[Math.min(n, steps.length - 1)]! + (n > 10 ? 12 : 0);
        this.tone('triangle', mtof(m), mtof(m), 0.12, 0.13);
        this.tone('sine', mtof(m + 12), mtof(m + 12), 0.08, 0.04, 0.01);
        break;
      }
      case 'chain':
        if (this.ok(kind, 0.25)) [0, 4, 7, 11, 14].forEach((s, i) => this.tone('triangle', mtof(74 + s), mtof(74 + s), 0.2, 0.09, i * 0.06));
        break;
      case 'eat':
        if (this.ok(kind, 0.1)) for (let i = 0; i < 3; i++) this.noise(0.04, 1200, 3, 0.05, i * 0.07);
        break;
      case 'grumble':
        if (this.ok(kind, 0.4)) this.tone('sawtooth', 110, 80, 0.4, 0.05, 0, 400);
        break;
      case 'wave':
        if (this.ok(kind, 0.5)) {
          this.tone('sine', mtof(84), mtof(84), 0.6, 0.06);
          this.tone('sine', mtof(91), mtof(91), 0.6, 0.03, 0.03);
        }
        break;
      case 'treat':
        if (this.ok(kind, 0.2)) [0, 7, 12, 16].forEach((s, i) => this.tone('triangle', mtof(79 + s), mtof(79 + s), 0.22, 0.08, i * 0.07));
        break;
      case 'combo':
        if (this.ok(kind, 0.3)) [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone('triangle', mtof(72 + s), mtof(72 + s), 0.25, 0.08, i * 0.06));
        break;
      case 'levelup':
        if (this.ok(kind, 0.3)) [0, 5, 9, 12].forEach((s, i) => this.tone('sine', mtof(76 + s), mtof(76 + s), 0.3, 0.1, i * 0.09));
        break;
      case 'bigfriend':
        if (this.ok(kind, 0.5)) [0, 7, 12, 16].forEach((s) => this.tone('sine', mtof(48 + s), mtof(48 + s), 1.4, 0.08, 0, 1500));
        break;
      case 'cleared':
        if (this.ok(kind, 1)) [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => this.tone('triangle', mtof(67 + s), mtof(67 + s), 0.35, 0.09, i * 0.12));
        break;
      case 'buy':
        if (this.ok(kind, 0.05)) {
          this.tone('triangle', mtof(79), mtof(79), 0.1, 0.1);
          this.tone('triangle', mtof(84), mtof(84), 0.14, 0.1, 0.06);
        }
        break;
      case 'hiss':
        if (this.ok(kind, 0.15)) this.noise(0.18, 3500, 0.7, 0.05);
        break;
      case 'quack':
        if (this.ok(kind, 0.12)) this.tone('sawtooth', 600 * r, 450, 0.1, 0.05, 0, 1400);
        break;
      case 'page':
        if (this.ok(kind, 0.08)) this.noise(0.1, 2200, 0.6, 0.04);
        break;
    }
  }

  // ------------------------------------------------------------------------------------------------ music

  playMusic(theme: Theme): void {
    if (this.theme === theme) return;
    this.theme = theme;
    if (!this.ctx) return;
    clearInterval(this.timer);
    this.nextBeat = this.ctx.currentTime + 0.3;
    this.beat = 0;
    this.timer = setInterval(() => this.schedule(), 60) as unknown as number;
  }

  stopMusic(): void {
    clearInterval(this.timer);
    this.theme = null;
  }

  private schedule(): void {
    const c = this.ctx;
    if (!c || !this.theme || c.state !== 'running') return;
    const sc = SCALES[this.theme];
    const spb = 60 / sc.bpm / 2; // eighth notes
    while (this.nextBeat < c.currentTime + 0.25) {
      const t = this.nextBeat;
      const b = this.beat;
      const bar = Math.floor(b / 8);
      const chord = sc.chords[bar % sc.chords.length]!;
      const delay = Math.max(0, t - c.currentTime);
      if (this.vol.music > 0.001) {
        if (b % 8 === 0) {
          // a soft pad and bass
          for (const s of chord) this.tone('sine', mtof(sc.root - 12 + s), mtof(sc.root - 12 + s), spb * 7.5, 0.05, delay, 900, this.music);
          this.tone('sine', mtof(sc.root - 24 + chord[0]!), mtof(sc.root - 24 + chord[0]!), spb * 4, 0.09, delay, 400, this.music);
        }
        // a music-box line: chord tones and scale steps, sparse and gentle
        const rnd = Math.sin(b * 12.9898 + bar * 78.233) * 43758.5453;
        const r = rnd - Math.floor(rnd);
        if (b % 2 === 0 || r > 0.7) {
          if (r > 0.25) {
            const pool = [...chord.map((s) => s + 12), ...sc.steps.map((s) => s + 12)];
            const note = sc.root + pool[Math.floor(r * 997) % pool.length]!;
            this.tone(sc.wave, mtof(note), mtof(note), spb * 1.8, 0.045, delay, 3000, this.music);
          }
        }
      }
      this.nextBeat += spb;
      this.beat++;
    }
  }

  // ------------------------------------------------------------------------------------------------ ambience

  ambience(kind: string): void {
    if (this.ambKind === kind) return;
    for (const n of this.ambNodes) {
      try {
        (n as AudioScheduledSourceNode).stop?.();
        n.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.ambNodes = [];
    this.ambKind = kind;
    const c = this.ctx;
    if (!c || !this.noiseBuf) return;
    const bed = (freq: number, q: number, level: number, lfo = 0.1): void => {
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.value = level;
      const l = c.createOscillator();
      l.frequency.value = lfo;
      const lg = c.createGain();
      lg.gain.value = level * 0.5;
      l.connect(lg);
      lg.connect(g.gain);
      s.connect(f);
      f.connect(g);
      g.connect(this.amb);
      s.start();
      l.start();
      this.ambNodes.push(s, l, g, f, lg);
    };
    if (kind === 'stream') bed(700, 0.6, 0.12, 0.07);
    else if (kind === 'wind') bed(400, 0.4, 0.14, 0.05);
    else bed(1800, 0.3, 0.025, 0.05);
    // birdsong now and then
    if (kind === 'birds' || kind === 'stream') {
      const chirp = (): void => {
        if (this.ambKind !== kind || !this.ctx) return;
        if (this.vol.ambience > 0.001 && this.ctx.state === 'running') {
          const base = 1800 + Math.random() * 1500;
          for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone('sine', base, base * 1.3, 0.07, 0.04, i * 0.1, undefined, this.amb);
        }
        setTimeout(chirp, 2500 + Math.random() * 6000);
      };
      setTimeout(chirp, 1500);
    }
  }
}

export const audio = new Audio();
export type { Theme };
