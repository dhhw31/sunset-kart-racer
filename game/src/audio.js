// Procedural WebAudio: engine hum, drift screech, item chimes and jingles.
// No audio files; the context starts on the first user gesture.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);

    // engine: two detuned saws through a lowpass, pitch follows speed
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900; filter.Q.value = 2;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    const gB = ctx.createGain(); gB.gain.value = 0.4;
    this.oscA.connect(filter); this.oscB.connect(gB); gB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    this.filter = filter;

    // looping noise for drift screech / boost whoosh
    const len = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass'; this.noiseFilter.frequency.value = 1400; this.noiseFilter.Q.value = 6;
    this.noiseGain = ctx.createGain(); this.noiseGain.gain.value = 0;
    noise.connect(this.noiseFilter); this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    noise.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  // speedRatio 0..1.3, drifting/boosting flags drive the noise bed
  update(speedRatio, running, drifting, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165;
    this.oscA.frequency.setTargetAtTime(freq, t, 0.05);
    this.oscB.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.05);
    this.filter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(running ? 0.05 + speedRatio * 0.05 : 0, t, 0.1);
    const noise = drifting ? 0.10 : boosting ? 0.07 : 0;
    this.noiseFilter.frequency.setTargetAtTime(drifting ? 1900 : 700, t, 0.08);
    this.noiseGain.gain.setTargetAtTime(noise, t, 0.06);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.10); }
  pickup() { this.tone(990, 0.14, 'sine', 0.16); this.tone(1480, 0.22, 'sine', 0.16, 0.07); }
  useItem() { this.tone(520, 0.35, 'sawtooth', 0.08, 0, 1560); }
  bump() { this.tone(120, 0.18, 'triangle', 0.22, 0, 60); }
  lap() { this.tone(784, 0.16, 'triangle', 0.16); this.tone(1046, 0.28, 'triangle', 0.16, 0.12); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, i === 5 ? 0.7 : 0.2, 'triangle', 0.18, i * 0.16));
  }
}
