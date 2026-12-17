/**
 * Procedural Web Audio API sound effect synthesizer (non-musical SFX).
 * Safely handles browser autoplay policies and mute toggles.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume = 0.14
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  private playNoise(durationSec: number, filterFreq: number, volume = 0.12): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playSwordSwing(): void {
    this.playNoise(0.11, 1400, 0.13);
    this.playTone(420, 140, 0.09, 'triangle', 0.08);
  }

  public playEnemyHit(): void {
    this.playNoise(0.07, 700, 0.14);
    this.playTone(210, 75, 0.08, 'square', 0.09);
  }

  public playEnemyDeath(): void {
    this.playTone(240, 65, 0.16, 'sawtooth', 0.1);
  }

  public playPlayerHurt(): void {
    this.playTone(170, 52, 0.2, 'sawtooth', 0.16);
    this.playNoise(0.12, 420, 0.14);
  }

  public playDash(): void {
    this.playNoise(0.12, 2200, 0.1);
    this.playTone(260, 520, 0.08, 'sine', 0.06);
  }

  public playBowShoot(): void {
    this.playTone(540, 210, 0.08, 'triangle', 0.08);
  }

  public playBossSlam(): void {
    this.playTone(110, 32, 0.34, 'sawtooth', 0.2);
    this.playNoise(0.28, 280, 0.2);
  }

  public playWaveStart(): void {
    this.playTone(260, 390, 0.22, 'triangle', 0.11);
  }

  public playUpgradePick(): void {
    this.playTone(380, 570, 0.12, 'triangle', 0.1);
  }

  public playVictory(): void {
    this.playTone(392, 587, 0.26, 'triangle', 0.12);
    setTimeout(() => this.playTone(523, 784, 0.32, 'triangle', 0.12), 140);
  }
}
