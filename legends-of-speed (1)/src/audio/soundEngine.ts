import { CarSpec } from '../types/game';
import {
  clearCustomGarageTrack,
  loadCustomGarageTrack,
  saveCustomGarageTrack,
} from './garageAudioStore';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  // Continuous engine nodes
  private engineRunning = false;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Continuous tire / nitro noise nodes
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private nitroSource: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  // Garage music state
  private garageMusicWanted = true;
  private garageMusicActive = false;
  private garageLoopTimer: number | null = null;
  private garageStep = 0;
  private garageBus: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private customAudioEl: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;
  private customTrackName: string | null = null;
  private customTrackRestored = false;
  private bundledTrackAvailable = false;
  private usingBundledTrack = false;
  private hasLocalOverride = false;
  private musicListeners = new Set<() => void>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
    }
    return buffer;
  }

  private notifyMusicListeners(): void {
    this.musicListeners.forEach((cb) => cb());
  }

  public subscribeMusicState(cb: () => void): () => void {
    this.musicListeners.add(cb);
    return () => {
      this.musicListeners.delete(cb);
    };
  }

  public getGarageMusicInfo(): {
    playing: boolean;
    enabled: boolean;
    hasCustomTrack: boolean;
    usingBundledTrack: boolean;
    trackLabel: string;
  } {
    return {
      playing: this.garageMusicActive && this.garageMusicWanted && !this.muted,
      enabled: this.garageMusicWanted,
      hasCustomTrack: this.hasLocalOverride,
      usingBundledTrack: this.usingBundledTrack,
      trackLabel: this.customTrackName ?? 'Rainy Night Cruise (Built-in)',
    };
  }

  private async checkBundledGarageTrack(): Promise<boolean> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return false;
    try {
      let res = await fetch('./audio/garage.mp3', { method: 'HEAD', cache: 'no-store' });
      if (res.status === 405) {
        res = await fetch('./audio/garage.mp3', {
          method: 'GET',
          headers: { Range: 'bytes=0-1' },
          cache: 'no-store',
        });
      }
      if (!res.ok) return false;
      const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
      // Reject SPA HTML fallback (e.g. Vite/Vercel returning index.html with 200 OK)
      if (!contentType || contentType.includes('text/html')) return false;
      return contentType.startsWith('audio/') || contentType === 'application/octet-stream';
    } catch {
      return false;
    }
  }

  private clearAttachedAudio(): void {
    const prevEl = this.customAudioEl;
    this.customAudioEl = null;
    if (prevEl) {
      prevEl.pause();
      prevEl.src = '';
    }
    if (this.customAudioUrl && this.customAudioUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.customAudioUrl);
    }
    this.customAudioUrl = null;
    this.customTrackName = null;
    this.hasLocalOverride = false;
    this.usingBundledTrack = false;
  }

  private attachAudioUrl(
    url: string,
    name: string,
    isLocalOverride: boolean,
    isBundled: boolean
  ): void {
    this.clearAttachedAudio();
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = this.muted ? 0 : 0.48;
    audio.addEventListener('error', () => {
      if (this.customAudioEl !== audio) return;
      const wasActive = this.garageMusicActive;
      this.clearAttachedAudio();
      if (wasActive && this.garageMusicWanted) {
        this.garageMusicActive = false;
        this.startGarageMusic();
      } else {
        this.notifyMusicListeners();
      }
    });
    this.customAudioUrl = url;
    this.customAudioEl = audio;
    this.customTrackName = name;
    this.hasLocalOverride = isLocalOverride;
    this.usingBundledTrack = isBundled;
  }

  public async restoreCustomGarageTrack(): Promise<void> {
    if (this.customTrackRestored) return;
    this.customTrackRestored = true;

    const [stored, hasBundled] = await Promise.all([
      loadCustomGarageTrack(),
      this.checkBundledGarageTrack(),
    ]);
    this.bundledTrackAvailable = hasBundled;

    if (this.hasLocalOverride) return;

    if (stored) {
      this.attachAudioUrl(URL.createObjectURL(stored.blob), stored.name, true, false);
    } else if (hasBundled) {
      this.attachAudioUrl('./audio/garage.mp3', 'Garage Soundtrack', false, true);
    } else {
      return;
    }

    if (this.garageMusicActive && this.garageMusicWanted) {
      this.stopGarageMusic();
      this.startGarageMusic();
    }
    this.notifyMusicListeners();
  }

  public async setCustomGarageTrack(file: File): Promise<void> {
    const stored = await saveCustomGarageTrack(file);
    this.attachAudioUrl(URL.createObjectURL(stored.blob), stored.name, true, false);
    this.garageMusicWanted = true;
    this.stopGarageMusic();
    this.startGarageMusic();
    this.notifyMusicListeners();
  }

  public async removeCustomGarageTrack(): Promise<void> {
    await clearCustomGarageTrack();
    this.stopGarageMusic();
    const hasBundled = this.bundledTrackAvailable || (await this.checkBundledGarageTrack());
    this.bundledTrackAvailable = hasBundled;
    if (hasBundled) {
      this.attachAudioUrl('./audio/garage.mp3', 'Garage Soundtrack', false, true);
    } else {
      this.clearAttachedAudio();
    }
    if (this.garageMusicWanted) {
      this.startGarageMusic();
    }
    this.notifyMusicListeners();
  }

  public setGarageMusicEnabled(enabled: boolean): void {
    this.garageMusicWanted = enabled;
    if (enabled) {
      this.startGarageMusic();
    } else {
      this.stopGarageMusic();
    }
    this.notifyMusicListeners();
  }

  public startGarageMusic(): void {
    if (!this.garageMusicWanted || this.garageMusicActive) return;

    if (this.customAudioEl) {
      this.customAudioEl.volume = this.muted ? 0 : 0.48;
      this.garageMusicActive = true;
      void this.customAudioEl.play().catch(() => {
        // Browser autoplay blocked until first user gesture; retry on next unlock
        this.garageMusicActive = false;
        this.notifyMusicListeners();
      });
      this.notifyMusicListeners();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    this.garageBus = ctx.createGain();
    this.garageBus.gain.setValueAtTime(0.001, now);
    this.garageBus.gain.setTargetAtTime(0.28, now, 0.25);
    this.garageBus.connect(this.compressor);

    // Subtle rainy garage ambience
    if (this.noiseBuffer) {
      this.rainSource = ctx.createBufferSource();
      this.rainSource.buffer = this.noiseBuffer;
      this.rainSource.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.7;
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0.045;
      this.rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.garageBus);
      this.rainSource.start(now);
    }

    this.garageStep = 0;
    this.garageMusicActive = true;
    this.scheduleGarageStep();
    this.garageLoopTimer = window.setInterval(() => {
      this.scheduleGarageStep();
    }, 158); // ~95 BPM 16th-note West-Coast / rainy lounge pulse
    this.notifyMusicListeners();
  }

  private scheduleGarageStep(): void {
    if (!this.garageMusicActive || !this.ctx || !this.garageBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const step = this.garageStep % 32;
    this.garageStep += 1;

    // Kick on 0, 6, 10, 16, 22, 26
    if (step === 0 || step === 6 || step === 10 || step === 16 || step === 22 || step === 26) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(112, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.garageBus);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // Crisp rimshot/snare on backbeat 4, 12, 20, 28
    if ((step === 4 || step === 12 || step === 20 || step === 28) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.value = 1200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.garageBus);
      src.start(now);
      src.stop(now + 0.12);
    }

    // Soft hi-hat tick every 2 steps
    if (step % 2 === 0 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(step % 4 === 0 ? 0.032 : 0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.garageBus);
      src.start(now);
      src.stop(now + 0.05);
    }

    // Deep West-Coast E-minor cruising bassline
    const bassNotes: Record<number, number> = {
      0: 41.2, // E1
      3: 41.2,
      6: 49.0, // G1
      10: 55.0, // A1
      14: 49.0,
      16: 41.2,
      19: 41.2,
      22: 61.74, // B1
      26: 55.0, // A1
      28: 49.0,
      30: 46.25, // F#1
    };
    const bassFreq = bassNotes[step];
    if (bassFreq) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassFreq, now);
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.garageBus);
      osc.start(now);
      osc.stop(now + 0.34);
    }

    // Warm electric Rhodes minor-9th chords on bar starts & accents
    const chordMap: Record<number, number[]> = {
      0: [164.81, 196.0, 246.94, 293.66], // Em7
      8: [164.81, 220.0, 246.94, 329.63], // Em11
      16: [146.83, 196.0, 246.94, 293.66], // D6/9 feel
      24: [164.81, 196.0, 246.94, 369.99], // Em9
    };
    const chord = chordMap[step];
    if (chord) {
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
        osc.connect(gain);
        gain.connect(this.garageBus!);
        osc.start(now);
        osc.stop(now + 1.18);
      });
    }
  }

  public stopGarageMusic(): void {
    this.garageMusicActive = false;
    if (this.garageLoopTimer !== null) {
      window.clearInterval(this.garageLoopTimer);
      this.garageLoopTimer = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // ignore
      }
      this.rainSource = null;
      this.rainGain = null;
    }
    if (this.garageBus) {
      try {
        this.garageBus.disconnect();
      } catch {
        // ignore
      }
      this.garageBus = null;
    }
    this.notifyMusicListeners();
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
    if (this.customAudioEl) {
      this.customAudioEl.volume = muted ? 0 : 0.48;
    }
    this.notifyMusicListeners();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startEngine(car: CarSpec): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    this.stopEngine();

    const now = ctx.currentTime;
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc2 = ctx.createOscillator();
    this.engineFilter = ctx.createBiquadFilter();
    this.engineGain = ctx.createGain();

    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type =
      car.engineCharacter === 'v8' || car.engineCharacter === 'v12' ? 'square' : 'triangle';

    this.engineOsc1.frequency.setValueAtTime(car.basePitchHz, now);
    this.engineOsc2.frequency.setValueAtTime(car.basePitchHz * 0.5, now);

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(280, now);
    this.engineFilter.Q.setValueAtTime(2.8, now);

    this.engineGain.gain.setValueAtTime(0.001, now);
    this.engineGain.gain.setTargetAtTime(0.14, now, 0.08);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.45;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(osc2Gain);
    osc2Gain.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.compressor);

    this.engineOsc1.start(now);
    this.engineOsc2.start(now);

    if (this.noiseBuffer) {
      this.screechSource = ctx.createBufferSource();
      this.screechSource.buffer = this.noiseBuffer;
      this.screechSource.loop = true;
      this.screechFilter = ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1350;
      this.screechFilter.Q.value = 3.5;
      this.screechGain = ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechSource.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.compressor);
      this.screechSource.start(now);

      this.nitroSource = ctx.createBufferSource();
      this.nitroSource.buffer = this.noiseBuffer;
      this.nitroSource.loop = true;
      this.nitroFilter = ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 620;
      this.nitroFilter.Q.value = 1.6;
      this.nitroGain = ctx.createGain();
      this.nitroGain.gain.value = 0;
      this.nitroSource.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.compressor);
      this.nitroSource.start(now);
    }

    this.engineRunning = true;
  }

  public updateEngine(
    car: CarSpec,
    speedRatio: number,
    throttle: boolean,
    boosting: boolean,
    screechAmount: number,
    offRoadRumble: number
  ): void {
    if (!this.engineRunning || !this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const clampedRatio = Math.max(0, Math.min(1.3, speedRatio));

    const gears = car.gears;
    const scaled = Math.min(gears - 0.01, clampedRatio * gears);
    const gearIdx = Math.floor(scaled);
    const gearProgress = scaled - gearIdx;

    const rpmNorm = clampedRatio < 0.03 ? 0.18 : 0.34 + gearProgress * 0.66 + gearIdx * 0.04;
    const boostPitch = boosting ? 1.16 : 1.0;
    const targetFreq = car.basePitchHz * (0.85 + rpmNorm * 2.1) * boostPitch;

    this.engineOsc1.frequency.setTargetAtTime(targetFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(
      targetFreq * (car.engineCharacter === 'v10' || car.engineCharacter === 'hybrid' ? 1.5 : 0.5),
      now,
      0.04
    );

    const filterFreq = 220 + rpmNorm * (throttle || boosting ? 1500 : 750);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.05);

    const targetGain = (throttle || boosting ? 0.19 : 0.11) + (boosting ? 0.04 : 0);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.06);

    if (this.screechGain && this.screechFilter) {
      const rumbleGain = Math.min(0.24, screechAmount * 0.16 + offRoadRumble * 0.18);
      this.screechFilter.frequency.setTargetAtTime(
        offRoadRumble > screechAmount ? 380 : 1450,
        now,
        0.04
      );
      this.screechGain.gain.setTargetAtTime(rumbleGain, now, 0.04);
    }

    if (this.nitroGain && this.nitroFilter) {
      this.nitroFilter.frequency.setTargetAtTime(boosting ? 920 : 500, now, 0.08);
      this.nitroGain.gain.setTargetAtTime(boosting ? 0.22 : 0, now, 0.06);
    }
  }

  public stopEngine(): void {
    if (!this.engineRunning) return;
    this.engineRunning = false;
    const nodes = [
      this.engineOsc1,
      this.engineOsc2,
      this.screechSource,
      this.nitroSource,
    ];
    for (const node of nodes) {
      if (node) {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // ignore already stopped
        }
      }
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.screechSource = null;
    this.screechFilter = null;
    this.screechGain = null;
    this.nitroSource = null;
    this.nitroFilter = null;
    this.nitroGain = null;
  }

  public playShowroomRev(car: CarSpec): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    filter.type = 'lowpass';
    filter.Q.value = 3.2;

    const base = car.basePitchHz;
    osc1.frequency.setValueAtTime(base * 1.1, now);
    osc1.frequency.exponentialRampToValueAtTime(base * 3.1, now + 0.38);
    osc1.frequency.exponentialRampToValueAtTime(base * 1.25, now + 1.05);

    osc2.frequency.setValueAtTime(base * 0.55, now);
    osc2.frequency.exponentialRampToValueAtTime(base * 1.55, now + 0.38);
    osc2.frequency.exponentialRampToValueAtTime(base * 0.65, now + 1.05);

    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(360, now + 1.05);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.15);
    osc2.stop(now + 1.15);
  }

  public playCountdownBeep(isGo: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const freqs = isGo ? [587.33, 880, 1174.66] : [440];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isGo ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isGo ? 0.16 : 0.2, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.45 : 0.22));

      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(now + idx * 0.015);
      osc.stop(now + (isGo ? 0.48 : 0.25));
    });
  }

  public playCollision(intensity = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);

    gain.gain.setValueAtTime(Math.min(0.35, 0.25 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playOvertakeChime(newPosition: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const notes = newPosition <= 3 ? [659.25, 880, 1046.5] : [523.25, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.25);
    });
  }

  public playBoostPad(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playPurchaseSuccess(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.001, now + i * 0.065);
      gain.gain.linearRampToValueAtTime(0.16, now + i * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.28);
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.32);
    });
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playRaceFinish(position: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const melody =
      position === 1
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : position <= 3
        ? [440, 554.37, 659.25, 880]
        : [392, 349.23, 329.63];

    melody.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = position <= 3 ? 'triangle' : 'sine';
      const t = now + i * 0.095;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}

export const soundEngine = new SoundEngine();
