// Music, ambience and UI effects share the same mixer.
class Foley {
  constructor(onChange) {
    this.onChange = onChange;
    this.enabled = true;
    this.scene = 0;
    this.layers = [];
    this.sceneVoices = new Map();
    this.transition = true;
    this.preloadTimer = 0;

    this.paused = false;
    this.loaded = 0;
  }
  unlock(prime = false) {
    if (!this.enabled) return;
    try {
      this.activate(prime);
    } catch {
      this.onChange(false, "声音暂不可用");
      if (!this.score && this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    }
  }
  activate(prime) {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        this.onChange(false, "当前浏览器不支持音效");
        return;
      }
      const c = (this.ctx = new AC());
      this.master = c.createGain();
      this.master.gain.value = 0.76;
      this.compressor = c.createDynamicsCompressor();
      this.compressor.threshold.value = -8;
      this.compressor.ratio.value = 5;
      this.compressor.knee.value = 9;
      this.master.connect(this.compressor).connect(c.destination);
      this.fx = c.createGain();
      this.fx.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.buildReelBus(c);
      this.score = new Score(c, this.master, this.filter, this.onChange);
      this.layers = atmospheres.map((url, i) => {
        const gain = c.createGain();
        gain.gain.value = 0;
        gain.connect(this.master);
        loadLoop(c, url)
          .then((buffer) => {
            const s = c.createBufferSource();
            s.buffer = buffer;
            s.loop = true;
            s.connect(gain);

            s.start();
            this.loaded++;
            this.mix();
          })
          .catch(() => this.onChange(this.enabled, "环境声解码失败"));
        return gain;
      });

      c.onstatechange = () => {
        this.onChange(this.enabled && c.state === "running");
        if (c.state === "running" && this.enabled) this.playScore();
      };
      this.mix();
    }
    if (!prime && this.ctx.state !== "running")
      this.ctx.resume().catch(() => this.onChange(false, "点按以启用声音"));
    if (this.ctx.state === "running" || !prime) this.playScore();
    this.onChange(this.ctx.state === "running");
  }
  playScore(resume = false) {
    if (this.score && (this.enabled || this.score.current))
      this.score
        .select(this.transition ? null : this.scene, resume)
        .catch(() => this.onChange(false, "点按重试声音"));
  }
  reveal(index, amount) {
    const tone = this.score?.current?.tone;
    if (!this.transition && tone?.index === index) tone.move(amount);
  }
  toggle() {
    if (this.ctx && this.ctx.state === "running" && this.score?.request !== null)
      this.enabled = !this.enabled;
    else this.enabled = true;
    this.unlock();
    this.mix();
    this.onChange(this.enabled && this.ctx?.state === "running");
    if (!this.enabled) this.stopSceneVoices();
    if (this.enabled && !this.transition && this.scene === 0) this.tick(0);
  }
  mix() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const glide = (node, target, rate) => {
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(target, t, rate);
    };
    glide(this.master, this.enabled && !this.paused ? 0.76 : 0, 0.016);
    this.layers.forEach((g, i) =>
      glide(g, i === this.scene && !this.transition ? 0.16 : 0, this.transition ? 0.026 : 0.12),
    );
    glide(this.fx, this.transition ? 0 : 0.46, 0.024);
  }
  focus(active) {
    this.paused = !active;
    if (!active) this.stopSceneVoices();
    this.mix();
  }
  // Cancel queued footsteps as well as fading out the currently audible effect.
  // The looping ambience and Space cues have their own independent envelopes.
  stopSceneVoices() {
    if (!this.sceneVoices.size) return;
    const t = this.ctx.currentTime;
    for (const [source, gain] of this.sceneVoices) {
      const level = gain.value;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(level, t);
      gain.linearRampToValueAtTime(0, t + 0.015);
      source.stop(t + 0.016);
    }
    this.sceneVoices.clear();
  }
  // A damped resonator or filtered noise pulse. Each event has its own
  // envelope, pan and decay, including the reflected taps across the water.
  pulse(freq, end, length, level, pan = 0, delay = 0, type = "sine", bus = this.fx) {
    if (!this.ctx || !this.enabled || this.paused) return;
    const c = this.ctx,
      t = c.currentTime + delay;
    const g = c.createGain(),
      p = c.createStereoPanner();
    // Future footsteps must stay silent even when a cut cancels the envelope.
    g.gain.value = 0;
    let s, pitch;
    if (type === "noise") {
      s = c.createBufferSource();
      s.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 1.4;
      pitch = f.frequency;
      s.connect(f).connect(g);
    } else {
      s = c.createOscillator();
      s.type = type;
      pitch = s.frequency;
      s.connect(g);
    }
    pitch.setValueAtTime(freq, t);
    pitch.exponentialRampToValueAtTime(end, t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.023, length * 0.14));
    g.gain.exponentialRampToValueAtTime(0.00005, t + length);
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p).connect(bus);
    if (bus === this.fx) {
      this.sceneVoices.set(s, g.gain);
      s.onended = () => this.sceneVoices.delete(s);
    }
    if (s.buffer) s.start(t, Math.random());
    else s.start(t);
    s.stop(t + length + 0.002);
  }
  tick(m) {
    this.pulse(m % 2 ? 2550 : 3260, 990, 0.044, 0.32, 0.14, 0, "noise");
    this.pulse(m % 2 ? 1040 : 1325, 540, 0.053, 0.085, -0.03, 0.007, "triangle");
  }
  clue(n) {
    this.pulse(96 + n * 23, 48, 0.74, 0.17);
    this.pulse(650 + n * 75, 646 + n * 75, 1.2, 0.07, -0.18, 0.015);
    this.pulse(1900, 580, 0.46, 0.13, 0.25, 0.085, "noise");
  }
  door(n, slot) {
    // The path controls the gait. Its current position controls stereo placement.
    const side = (slot - 1) * 0.6;
    this.pulse(1060 + n * 260, 155, 0.59, 0.45, side, 0, "noise");
    this.pulse(186 + n * 48, 105 + n * 66, 0.29, 0.077, side, 0.04, "triangle");
    for (let i = 0; i < n + 2; i++) {
      let t = 0.29 + 0.19 * i,
        pan = side + (i % 2 ? 0.09 : -0.09);
      this.pulse(116 + n * 15, 40, 0.24, 0.23, pan, t);
      this.pulse(560 + n * 210, 80, 0.26, 0.35, pan, t, "noise");
    }
    this.pulse(110, 49, 0.38, 0.2, side, 1.2);
    this.pulse(1400, 260, 0.15, 0.3, side, 1.22, "noise");
  }
  drop(x, y, speed) {
    const pan = x * 1.64 - 0.82,
      freq = 790 - y * 465;
    this.pulse(1300 + speed * 1900, 390, 0.35, 0.15 + speed * 0.18, pan, 0, "noise");
    for (let i = 0; i < 3; i++)
      this.pulse(freq * 0.58, freq * 1.31, 0.25, 0.085 / (1 + i * 2), i % 2 ? -pan : pan, 0.17 * i);
    if (this.ctx) {
      const t = this.ctx.currentTime,
        g = this.layers[2].gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0.21 + speed * 0.14, t, 0.04);
      g.setTargetAtTime(0.16, t + 0.16, 0.36);
    }
  }
  glow(x) {
    this.pulse(432 + x * 240, 298 + x * 200, 1.35, 0.042, x - 0.5);
    this.pulse(1060 + x * 453, 1070 + x * 453, 1.15, 0.017, 0.5 - x, 0.07);
  }
  scan(i, strength, pan, locked) {
    const f = [412, 203, 891][i];
    if (locked) {
      this.pulse(f * 1.8, f, 0.57, 0.083, pan);
      this.pulse(f, f * 0.994, 0.74, 0.037, -pan, 0.13, "triangle");
      return;
    }
    this.pulse(1740, 830, 0.41, 0.105 * (1 - strength) + 0.002, pan, 0, "noise");
    if (strength < 0.15) return;
    if (i === 0) this.pulse(380, 540, 0.38, 0.054 * strength, pan);
    if (i === 1) {
      this.pulse(170, 67, 0.31, 0.137 * strength, pan);
      this.pulse(105, 70, 0.19, 0.064 * strength, pan, 0.14);
    }
    if (i === 2) this.pulse(986, 862, 0.26, 0.049 * strength, pan, 0, "triangle");
  }
  thought(i) {
    if (i === 0) {
      for (const t of [0, 0.078, 0.21]) {
        this.pulse(3100, 800, 0.068, 0.35, -0.35, t, "noise");
        this.pulse(640, 216, 0.11, 0.1, -0.25, t, "triangle");
      }
    } else if (i === 1) {
      this.pulse(145, 51, 0.32, 0.21);
      this.pulse(102, 45, 0.36, 0.17, 0.12, 0.16);
    } else {
      this.pulse(2930, 410, 0.64, 0.22, 0.49, 0, "noise");
      this.pulse(1721, 1624, 0.54, 0.06, 0.45, 0.05);
    }
  }
  verdict(i) {
    if (i === 0) {
      this.pulse(121, 108, 1.6, 0.22, 0.28);
      this.pulse(185, 160, 1.4, 0.12, 0.48, 0.17);
    } else {
      for (const t of [0, 0.11, 0.23, 0.65, 0.76, 0.88]) {
        this.pulse(1266, 1257, 0.25, 0.058, -0.5, t);
        this.pulse(1751, 1718, 0.22, 0.037, -0.5, t + 0.02);
      }
    }
  }
  buildReelBus(c) {
    const filter = (this.filter = c.createBiquadFilter());
    filter.type = "lowpass";
    filter.Q.value = 0;
    filter.frequency.value = 327;
    filter.connect(this.master);
    const air = c.createBufferSource();
    this.sweep = c.createGain();
    this.sweep.gain.value = 0;
    air.buffer = this.noise;
    air.loop = true;
    air.connect(this.sweep).connect(filter);
    air.start();
  }
  charge(ms, index) {
    this.stopSceneVoices();
    this.transition = true;
    this.unlock();
    this.mix();
    if (!this.ctx) return;
    this.playScore();
    // Preload silently. Only a completed key release selects this song.
    clearTimeout(this.preloadTimer);
    this.preloadTimer = setTimeout(() => this.score?.preload(index), 85);
    const t = this.ctx.currentTime,
      f = this.filter.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(400, t);
    f.exponentialRampToValueAtTime(Math.min(22000, this.ctx.sampleRate * 0.499), t + ms / 1000);
    this.sweep.gain.setTargetAtTime(0.003, t, 0.055);
    this.pulse(152, 55, 0.16, 0.09, 0, 0, "sine", this.master);
    this.pulse(5700, 1250, 0.114, 0.22, 0, 0.003, "noise", this.master);
  }
  ready() {
    this.pulse(938, 931, 0.38, 0.062, 0, 0, "sine", this.master);
    this.pulse(1740, 1720, 0.34, 0.027, 0, 0, "sine", this.master);
  }
  wait(fraction = null) {
    this.transition = true;
    this.mix();
    if (this.ctx?.state === "running") this.playScore();
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      f = this.filter.frequency;
    const value = Math.max(327, f.value);
    f.cancelScheduledValues(t);
    f.setValueAtTime(value, t);
    f.exponentialRampToValueAtTime(327, t + 0.017 + Math.min(1, fraction || 0) * 0.333);
    this.sweep.gain.setTargetAtTime(0, t, 0.05);
  }
  enter(i, accent = true) {
    this.stopSceneVoices();
    clearTimeout(this.preloadTimer);
    this.scene = i;
    this.transition = false;
    this.mix();
    this.playScore(!accent);
    if (!this.ctx) return;
    this.sweep.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    if (accent) {
      this.pulse(183, 42, 0.49, 0.105);
      this.pulse(2250, 130, 0.38, 0.1, 0, 0, "noise");
    }
  }
}
