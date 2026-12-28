import { TeloletId } from './types';

export class TruckAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private muted = false;
  private teloletPlaying = false;
  private reverseBeepTimer: number | null = null;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
    }
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setEngineState(running: boolean, rpmNorm: number, reversing: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (running) {
      if (!this.engineOsc1) {
        this.engineOsc1 = this.ctx.createOscillator();
        this.engineOsc2 = this.ctx.createOscillator();
        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineGain = this.ctx.createGain();

        this.engineOsc1.type = 'sawtooth';
        this.engineOsc2.type = 'triangle';
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.value = 180;
        this.engineFilter.Q.value = 2.8;
        this.engineGain.gain.value = 0.001;

        this.engineOsc1.connect(this.engineFilter);
        this.engineOsc2.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.masterGain);

        this.engineOsc1.start(now);
        this.engineOsc2.start(now);
      }

      const clamped = Math.max(0, Math.min(1, rpmNorm));
      const baseFreq = 42 + clamped * 88;
      this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.08);
      this.engineFilter?.frequency.setTargetAtTime(145 + clamped * 360, now, 0.1);
      this.engineGain?.gain.setTargetAtTime(0.08 + clamped * 0.075, now, 0.12);
    } else if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.15);
    }

    if (running && reversing) {
      if (this.reverseBeepTimer === null) {
        this.playReverseBeep();
        this.reverseBeepTimer = window.setInterval(() => this.playReverseBeep(), 650);
      }
    } else if (this.reverseBeepTimer !== null) {
      window.clearInterval(this.reverseBeepTimer);
      this.reverseBeepTimer = null;
    }
  }

  private playReverseBeep() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 1120;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.015);
    gain.gain.setValueAtTime(0.055, now + 0.18);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playEngineStart() {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(28, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.52);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  public playAirBrake() {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.floor(this.ctx.sampleRate * 0.28);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playDoorToggle(open: boolean) {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(open ? 140 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 220 : 95, now + 0.16);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCoin() {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playBump() {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.2);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playTelolet(type: TeloletId): number {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.teloletPlaying) return 0;

    let pattern: Array<[number, number, number]> = [];
    // [freqHz, startOffsetSec, durationSec]
    if (type === 'angin') {
      pattern = [
        [293.66, 0, 0.55],
        [369.99, 0, 0.55],
      ];
    } else if (type === 'telolet_1') {
      pattern = [
        [392, 0.0, 0.14],
        [392, 0.18, 0.14],
        [523.25, 0.36, 0.22],
        [392, 0.64, 0.14],
        [392, 0.82, 0.14],
        [587.33, 1.0, 0.34],
      ];
    } else if (type === 'basuri_v3') {
      pattern = [
        [392, 0.0, 0.13],
        [440, 0.14, 0.13],
        [493.88, 0.28, 0.13],
        [523.25, 0.42, 0.18],
        [587.33, 0.62, 0.12],
        [523.25, 0.76, 0.12],
        [493.88, 0.9, 0.14],
        [440, 1.06, 0.14],
        [392, 1.22, 0.28],
        [523.25, 1.54, 0.35],
      ];
    } else {
      pattern = [
        [392, 0.0, 0.11],
        [523.25, 0.12, 0.11],
        [659.25, 0.24, 0.16],
        [587.33, 0.42, 0.11],
        [523.25, 0.54, 0.11],
        [659.25, 0.66, 0.14],
        [783.99, 0.82, 0.22],
        [659.25, 1.06, 0.11],
        [587.33, 1.18, 0.11],
        [523.25, 1.3, 0.16],
        [392, 1.48, 0.11],
        [523.25, 1.6, 0.34],
      ];
    }

    const totalDur = Math.max(...pattern.map(([, s, d]) => s + d)) + 0.08;
    this.teloletPlaying = true;
    window.setTimeout(() => {
      this.teloletPlaying = false;
    }, totalDur * 1000);

    if (this.muted) return totalDur;
    const now = this.ctx.currentTime;

    for (const [freq, startOff, dur] of pattern) {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(freq, now + startOff);
      osc2.frequency.setValueAtTime(freq * 1.25, now + startOff); // horn harmony interval
      filter.type = 'lowpass';
      filter.frequency.value = 1850;
      gain.gain.setValueAtTime(0.001, now + startOff);
      gain.gain.linearRampToValueAtTime(0.11, now + startOff + 0.015);
      gain.gain.setValueAtTime(0.095, now + startOff + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOff + dur);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc1.start(now + startOff);
      osc2.start(now + startOff);
      osc1.stop(now + startOff + dur + 0.02);
      osc2.stop(now + startOff + dur + 0.02);
    }

    return totalDur;
  }

  public dispose() {
    if (this.reverseBeepTimer !== null) {
      window.clearInterval(this.reverseBeepTimer);
      this.reverseBeepTimer = null;
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.ctx?.close();
    } catch {
      // ignore close errors
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.ctx = null;
  }
}
