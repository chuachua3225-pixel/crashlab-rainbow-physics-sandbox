// sound.js - tiny WebAudio effects made in code: thuds, pops, a fuse
// hiss and the boom. No audio files, so the game stays fully offline.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) this.ctx = new AC();
  }

  tone(freq, seconds, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  noise(seconds, gain, low) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t);
  }

  thud(strength) {
    const s = Math.min(1, strength / 500);
    if (s < 0.12) return;
    this.noise(0.09 + s * 0.08, 0.12 * s, 500 + s * 700);
    this.tone(90 + s * 60, 0.1, 'sine', 0.1 * s, 45);
  }

  pop() {
    this.tone(520, 0.12, 'square', 0.06, 980);
  }

  sparkle() {
    this.tone(880, 0.16, 'sine', 0.09, 1320);
    setTimeout(() => this.tone(1174, 0.2, 'sine', 0.08, 1560), 70);
  }

  boom() {
    this.noise(0.55, 0.5, 900);
    this.tone(120, 0.5, 'sine', 0.4, 32);
  }

  launch() {
    this.noise(0.25, 0.22, 1600);
    this.tone(220, 0.22, 'sawtooth', 0.05, 660);
  }
}
