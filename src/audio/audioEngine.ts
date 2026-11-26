import { AudioSettings, SurfaceType, WeatherType } from '../types';

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private roadGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private ambientMusicTimer: number | null = null;

  private initialized = false;
  private settings: AudioSettings = {
    master: 0.7,
    music: 0.35,
    sfx: 0.85,
    voice: 0.8,
    spatialEnabled: true,
  };

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public applySettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.voiceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.master, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.music, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.04);
    this.voiceGain.gain.setTargetAtTime(this.settings.voice, now, 0.04);
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.voiceGain = ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Engine fundamental + sub-harmonic
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.08;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 280;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 48;

    this.engineSubOsc = ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 24;

    this.engineOsc.connect(engineFilter);
    this.engineSubOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);
    this.engineOsc.start();
    this.engineSubOsc.start();

    // Turbo / Retarder whistle
    this.turboGain = ctx.createGain();
    this.turboGain.gain.value = 0.0;
    this.turboOsc = ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 1200;
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.sfxGain);
    this.turboOsc.start();

    // White noise buffer for road & rain
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const roadSource = ctx.createBufferSource();
    roadSource.buffer = noiseBuffer;
    roadSource.loop = true;
    this.roadFilter = ctx.createBiquadFilter();
    this.roadFilter.type = 'bandpass';
    this.roadFilter.frequency.value = 400;
    this.roadGain = ctx.createGain();
    this.roadGain.gain.value = 0;
    roadSource.connect(this.roadFilter);
    this.roadFilter.connect(this.roadGain);
    this.roadGain.connect(this.sfxGain);
    roadSource.start();

    const rainSource = ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 2200;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSource.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);
    rainSource.start();

    this.initialized = true;
    this.applySettings(this.settings);
    this.startAmbientMusicLoop();
  }

  private startAmbientMusicLoop(): void {
    if (this.ambientMusicTimer !== null || !this.ctx || !this.musicGain) return;
    const chordFreqs = [130.81, 164.81, 196.0, 246.94, 293.66];
    let step = 0;
    this.ambientMusicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.settings.music <= 0.01) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = chordFreqs[step % chordFreqs.length];
      step++;
      const now = this.ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 3.9);
    }, 4000);
  }

  public updateTelemetryAudio(
    rpm: number,
    maxRpm: number,
    throttle: number,
    speedKmh: number,
    surface: SurfaceType,
    weather: WeatherType,
    stalled: boolean
  ): void {
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const rpmNorm = Math.max(0.1, Math.min(1.1, rpm / Math.max(1, maxRpm)));
    const freq = stalled ? 10 : 34 + rpmNorm * 95;

    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
    this.engineGain.gain.setTargetAtTime(stalled ? 0.0 : 0.06 + throttle * 0.08, now, 0.06);

    if (this.turboOsc && this.turboGain) {
      this.turboOsc.frequency.setTargetAtTime(900 + rpmNorm * 1400, now, 0.08);
      this.turboGain.gain.setTargetAtTime(throttle > 0.45 && !stalled ? 0.018 * rpmNorm : 0, now, 0.08);
    }

    if (this.roadGain && this.roadFilter) {
      const speedNorm = Math.min(1, Math.abs(speedKmh) / 110);
      const surfaceVol = surface === 'mud' ? 0.14 : surface === 'sand' ? 0.12 : surface === 'wet_asphalt' ? 0.1 : 0.06;
      const surfaceFreq = surface === 'mud' ? 240 : surface === 'sand' ? 680 : surface === 'wet_asphalt' ? 1100 : 420;
      this.roadGain.gain.setTargetAtTime(speedNorm * surfaceVol, now, 0.06);
      this.roadFilter.frequency.setTargetAtTime(surfaceFreq + speedNorm * 350, now, 0.06);
    }

    if (this.rainGain) {
      const rainVol = weather === 'storm' ? 0.09 : weather === 'rain' ? 0.05 : 0;
      this.rainGain.gain.setTargetAtTime(rainVol, now, 0.25);
    }
  }

  /**
   * 3D Spatial sound trigger with distance attenuation + Doppler frequency shift for passing traffic.
   */
  public playSpatialBurst(
    freqHz: number,
    durationSec: number,
    sourcePos: { x: number; y: number; z: number },
    listenerPos: { x: number; y: number; z: number },
    relativeApproachSpeedMs = 0
  ): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const dx = sourcePos.x - listenerPos.x;
    const dy = sourcePos.y - listenerPos.y;
    const dz = sourcePos.z - listenerPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 140) return;

    const doppler = 343 / Math.max(200, 343 - Math.max(-45, Math.min(45, relativeApproachSpeedMs)));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freqHz * doppler;

    const now = this.ctx.currentTime;
    const atten = Math.max(0.01, 1 - dist / 140) * 0.12;
    gain.gain.setValueAtTime(atten, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (this.settings.spatialEnabled && typeof this.ctx.createPanner === 'function') {
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 8;
      panner.maxDistance = 140;
      panner.positionX.value = dx;
      panner.positionY.value = dy;
      panner.positionZ.value = dz;
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      osc.connect(gain);
      gain.connect(this.sfxGain);
    }

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playHorn(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (const f of [220, 277.18]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  }

  public playAlertBeep(high = false): void {
    if (!this.initialized || !this.ctx || !this.voiceGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = high ? 880 : 540;
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.voiceGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public dispose(): void {
    if (this.ambientMusicTimer !== null) {
      clearInterval(this.ambientMusicTimer);
      this.ambientMusicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
