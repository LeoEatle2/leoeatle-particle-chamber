const clamp01 = value => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const TAU = Math.PI * 2;

const average = (values, start, end) => {
  let total = 0;
  let count = 0;
  for (let i = Math.max(0, start); i < Math.min(end, values.length); i += 1) {
    total += clamp01(values[i]);
    count += 1;
  }
  return count ? total / count : 0;
};

/**
 * Per-band automatic gain: tracks a slowly-decaying peak and a slowly-rising
 * noise floor, so quiet music still opens up and loud music stops clipping.
 */
class BandGain {
  constructor() {
    this.peak = 0.25;
    this.floor = 0.0;
  }

  apply(value, dt) {
    const v = clamp01(value);
    this.peak = Math.max(v, this.peak - dt * 0.09);
    this.floor = Math.min(v, this.floor + dt * 0.02);
    const span = Math.max(this.peak - this.floor, 0.07);
    return clamp01((v - this.floor) / span);
  }
}

/** Sliding statistics used for adaptive onset thresholds. */
class FluxHistory {
  constructor(size = 48) {
    this.values = new Float32Array(size);
    this.index = 0;
    this.filled = 0;
  }

  push(value) {
    this.values[this.index] = value;
    this.index = (this.index + 1) % this.values.length;
    this.filled = Math.min(this.filled + 1, this.values.length);
  }

  threshold() {
    if (!this.filled) return { mean: 0, cut: 0.05 };
    const arr = Array.from(this.values.subarray(0, this.filled)).sort((a, b) => a - b);
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    // Background = 25th percentile of recent flux. Robust even when strong
    // periodic onsets fill half the window (median/mean cuts self-suppress).
    const background = arr[Math.floor(arr.length * 0.25)];
    return { mean, cut: background * 1.5 + 0.04 };
  }
}

/**
 * Beat tracker: votes for a beat period using inter-onset intervals, then
 * phase-locks a beat grid onto recent onsets with a complex phasor average.
 * Confidence collapses gracefully back to plain onset pulses when the music
 * has no steady grid (or during breakdowns).
 */
class BeatTracker {
  constructor() {
    this.onsets = [];
    this.period = 0;
    this.phase = 0;
    this.confidence = 0;
    this.bpm = 0;
    this.lastEstimateAt = -1;
    this.lastBeatIndex = -1;
    this.lastOnsetAt = -10;
  }

  addOnset(time) {
    this.onsets.push(time);
    this.lastOnsetAt = time;
    while (this.onsets.length && time - this.onsets[0] > 12) this.onsets.shift();
  }

  estimate(time) {
    if (time - this.lastEstimateAt < 0.4) return;
    this.lastEstimateAt = time;
    const events = this.onsets;
    if (events.length < 6) {
      this.confidence *= 0.9;
      return;
    }
    const minPeriod = 60 / 200; // 200 BPM
    const maxPeriod = 60 / 70;  // 70 BPM
    let bestPeriod = 0;
    let bestScore = 0;
    // Coarse-to-fine period vote over onset pair intervals.
    for (let pass = 0; pass < 2; pass += 1) {
      const step = pass === 0 ? 0.004 : 0.0005;
      const from = pass === 0 ? minPeriod : Math.max(minPeriod, bestPeriod - 0.006);
      const to = pass === 0 ? maxPeriod : Math.min(maxPeriod, bestPeriod + 0.006);
      for (let p = from; p <= to; p += step) {
        let score = 0;
        for (let i = 0; i < events.length; i += 1) {
          for (let j = i + 1; j < events.length; j += 1) {
            const interval = events[j] - events[i];
            if (interval < minPeriod * 0.6) continue;
            const beats = interval / p;
            const nearest = Math.round(beats);
            if (nearest < 1 || nearest > 16) continue;
            const error = Math.abs(beats - nearest) / nearest;
            if (error < 0.06) score += (1 - error / 0.06) / nearest;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestPeriod = p;
        }
      }
    }
    if (!bestPeriod) {
      this.confidence *= 0.9;
      return;
    }
    // Phase lock: resultant length of onset phasors at the winning period.
    let sin = 0;
    let cos = 0;
    for (const t of events) {
      const angle = (t / bestPeriod) * TAU;
      sin += Math.sin(angle);
      cos += Math.cos(angle);
    }
    const n = events.length;
    const resultant = Math.sqrt(sin * sin + cos * cos) / n;
    const targetPhase = (Math.atan2(sin, cos) / TAU) * bestPeriod;
    const wasLocked = this.confidence >= 0.3 && this.period > 0;
    if (!wasLocked) {
      this.period = bestPeriod;
      this.phase = targetPhase;
      this.lastBeatIndex = Math.floor((time - this.phase) / this.period);
    } else {
      // Fold the phase error into +-half a beat and ease toward it, so the
      // running grid never jumps (which would re-fire or skip beat pulses).
      let diff = targetPhase - this.phase;
      diff = ((diff % bestPeriod) + bestPeriod * 1.5) % bestPeriod - bestPeriod * 0.5;
      this.phase += diff * 0.3;
      this.period += (bestPeriod - this.period) * 0.3;
    }
    this.confidence = clamp01(resultant * 1.15);
    this.bpm = 60 / this.period;
  }

  /** Returns beat/bar trigger strength for this frame. */
  update(time, dt) {
    const fresh = time - this.lastOnsetAt < 2.5;
    if (!fresh) this.confidence = Math.max(0, this.confidence - dt * 0.6);
    if (this.confidence < 0.3 || !this.period) return { beat: 0, bar: 0, phase: 0 };
    const position = (time - this.phase) / this.period;
    const index = Math.floor(position);
    let beat = 0;
    let bar = 0;
    if (index > this.lastBeatIndex) {
      this.lastBeatIndex = index;
      beat = this.confidence;
      if (((index % 4) + 4) % 4 === 0) bar = this.confidence;
    }
    const beatPhase = position - index;
    return { beat, bar, phase: beatPhase };
  }
}

/** Real-time audio input shared by Wallpaper Engine and the browser preview. */
export class ReactiveAudio {
  constructor(onStatus) {
    this.onStatus = onStatus;
    this.mode = 'idle';
    this.reactive = true;
    this.sensitivity = 1;
    this.beatLockEnabled = true;
    this.lastInputAt = 0;
    this.context = null;
    this.analyser = null;
    this.demo = null;
    this.file = null;
    this.fileUrl = '';
    this.microphone = null;
    this.raw = { bass: 0, mid: 0, high: 0, rms: 0 };
    this.values = {
      bass: 0, mid: 0, high: 0, rms: 0,
      pulse: 0, kick: 0, snare: 0, hat: 0,
      beat: 0, bar: 0, energy: 0,
      bpm: 0, beatConfidence: 0, beatPhase: 0,
    };
    this.spectrum = new Float32Array(48);
    this.mono = new Float32Array(64);
    this.previousMono = new Float32Array(64);
    // Wallpaper samples are linear 64-bin; Web Audio path is log-spaced 30 Hz–12 kHz.
    this.bandRanges = { bass: [0, 6], mid: [6, 25], high: [25, 56] };
    this.frequencyData = null;
    this.audioTime = 0;
    this.gains = { bass: new BandGain(), mid: new BandGain(), high: new BandGain(), rms: new BandGain() };
    this.flux = { bass: new FluxHistory(), mid: new FluxHistory(), high: new FluxHistory() };
    this.lastOnset = { bass: -10, mid: -10, high: -10 };
    this.beatTracker = new BeatTracker();
    this.pending = { kick: 0, snare: 0, hat: 0, pulse: 0 };
    this.handleWallpaperSamples = this.handleWallpaperSamples.bind(this);
  }

  get wallpaperAvailable() {
    return typeof window.wallpaperRegisterAudioListener === 'function';
  }

  registerWallpaperListener() {
    if (!this.wallpaperAvailable) return false;
    // Wallpaper Engine requires registration outside window.onload.
    window.wallpaperRegisterAudioListener(this.handleWallpaperSamples);
    this.mode = 'wallpaper';
    this.onStatus?.('系统音频 · Wallpaper Engine');
    return true;
  }

  handleWallpaperSamples(samples) {
    if (!this.reactive || !samples || samples.length < 128) return;
    const mono = new Float32Array(64);
    for (let i = 0; i < 64; i += 1) {
      mono[i] = (clamp01(samples[i]) + clamp01(samples[i + 64])) * 0.5;
    }
    this.mode = this.mode === 'demo' || this.mode === 'microphone' ? this.mode : 'wallpaper';
    this.lastInputAt = performance.now();
    this.acceptBands({
      bass: average(mono, 0, 6),
      mid: average(mono, 6, 25),
      high: average(mono, 25, 56),
      rms: average(mono, 0, 64),
    }, mono);
  }

  acceptBands(bands, monoSpectrum = null) {
    if (!this.reactive) return;
    const gain = this.sensitivity;
    this.raw.bass = clamp01(bands.bass * gain);
    this.raw.mid = clamp01(bands.mid * gain);
    this.raw.high = clamp01(bands.high * gain);
    this.raw.rms = clamp01(bands.rms * gain);
    if (monoSpectrum) {
      this.mono.set(monoSpectrum.subarray ? monoSpectrum.subarray(0, 64) : monoSpectrum.slice(0, 64));
      for (let i = 0; i < this.spectrum.length; i += 1) {
        const start = Math.floor(i * monoSpectrum.length / this.spectrum.length);
        const end = Math.floor((i + 1) * monoSpectrum.length / this.spectrum.length);
        this.spectrum[i] = average(monoSpectrum, start, Math.max(start + 1, end));
      }
      this.detectOnsets();
    }
  }

  /** Spectral-flux onsets per band with adaptive thresholds and refractory. */
  detectOnsets() {
    const now = this.audioTime;
    const ranges = this.bandRanges;
    let strongest = 0;
    for (const band of ['bass', 'mid', 'high']) {
      const [from, to] = ranges[band];
      let flux = 0;
      for (let i = from; i < to; i += 1) {
        const diff = this.mono[i] - this.previousMono[i];
        if (diff > 0) flux += diff * diff;
      }
      flux = Math.sqrt(flux / (to - from));
      const history = this.flux[band];
      const { cut } = history.threshold();
      const floor = 0.045; // ignore noise-level flux
      if (flux > Math.max(cut, floor) && now - this.lastOnset[band] > 0.11) {
        const strength = clamp01((flux - cut) / Math.max(cut, 0.05) + 0.35);
        this.lastOnset[band] = now;
        if (band === 'bass') {
          this.pending.kick = Math.max(this.pending.kick, strength);
          this.beatTracker.addOnset(now);
        } else if (band === 'mid') {
          this.pending.snare = Math.max(this.pending.snare, strength * 0.9);
        } else {
          this.pending.hat = Math.max(this.pending.hat, strength * 0.8);
        }
        strongest = Math.max(strongest, strength);
      }
      history.push(flux);
    }
    this.pending.pulse = Math.max(this.pending.pulse, strongest);
    this.previousMono.set(this.mono);
  }

  async ensureContext() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error('当前预览环境不支持 Web Audio');
      this.context = new AudioContext();
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.5;
      this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.context.state === 'suspended') await this.context.resume();
  }

  stopBrowserInputs() {
    if (this.demo) {
      this.demo.pause();
      this.demo.srcObject = null;
    }
    if (this.file) {
      this.file.pause();
      this.file.srcObject = null;
    }
    if (this.microphone) {
      this.microphone.getTracks().forEach(track => track.stop());
      this.microphone = null;
    }
  }

  async startDemo() {
    await this.ensureContext();
    this.stopBrowserInputs();
    if (!this.demo) {
      this.demo = new Audio('./test-track.wav');
      this.demo.loop = true;
      this.demo.preload = 'auto';
      const source = this.context.createMediaElementSource(this.demo);
      source.connect(this.analyser);
      this.analyser.connect(this.context.destination);
    }
    this.mode = 'demo';
    await this.demo.play();
    this.onStatus?.('测试音轨 · 128 BPM');
  }

  async startFile(file) {
    if (!(file instanceof File)) throw new Error('请选择有效的音频文件');
    await this.ensureContext();
    this.stopBrowserInputs();
    if (this.fileUrl) URL.revokeObjectURL(this.fileUrl);
    this.fileUrl = URL.createObjectURL(file);
    this.file = new Audio(this.fileUrl);
    this.file.loop = true;
    this.file.preload = 'auto';
    const source = this.context.createMediaElementSource(this.file);
    source.connect(this.analyser);
    this.analyser.connect(this.context.destination);
    this.mode = 'file';
    await this.file.play();
    this.onStatus?.(`正在分析：${file.name}`);
  }

  isPlaying() {
    if (this.mode === 'microphone') return Boolean(this.microphone);
    if (this.mode === 'file') return Boolean(this.file && !this.file.paused);
    if (this.mode === 'demo') return Boolean(this.demo && !this.demo.paused);
    return this.mode === 'wallpaper';
  }

  async togglePlayback() {
    const element = this.mode === 'file' ? this.file : this.mode === 'demo' ? this.demo : null;
    if (!element) {
      await this.startDemo();
      return;
    }
    if (element.paused) {
      await this.ensureContext();
      await element.play();
      this.onStatus?.(this.mode === 'file' ? '继续分析本地音乐' : '测试音轨 · 128 BPM');
    } else {
      element.pause();
      this.onStatus?.('已暂停 · 场景保持低幅呼吸');
    }
  }

  async startMicrophone() {
    await this.ensureContext();
    this.stopBrowserInputs();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('当前环境不支持麦克风输入');
    this.microphone = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    });
    const source = this.context.createMediaStreamSource(this.microphone);
    source.connect(this.analyser);
    // Do not connect the microphone to the speakers: that would cause feedback.
    this.mode = 'microphone';
    this.onStatus?.('麦克风实时输入');
  }

  readWebAudio() {
    if (!this.analyser || !['demo', 'file', 'microphone'].includes(this.mode)) return;
    if ((this.mode === 'demo' || this.mode === 'file') && !this.isPlaying()) return;
    this.analyser.getByteFrequencyData(this.frequencyData);
    const hzPerBin = this.context.sampleRate / this.analyser.fftSize;
    const bin = hz => Math.round(hz / hzPerBin);
    const normalized = Array.from(this.frequencyData, value => value / 255);
    const bass = average(normalized, bin(20), bin(150));
    const mid = average(normalized, bin(150), bin(2000));
    const high = average(normalized, bin(2000), bin(12000));
    // Log-spaced mono spectrum for the onset detector and ring/waveform.
    this.bandRanges = { bass: [0, 17], mid: [17, 45], high: [45, 64] };
    for (let i = 0; i < this.mono.length; i += 1) {
      const start = bin(30 * Math.pow(12000 / 30, i / this.mono.length));
      const end = bin(30 * Math.pow(12000 / 30, (i + 1) / this.mono.length));
      this.mono[i] = Math.sqrt(average(normalized, start, Math.max(start + 1, end)));
    }
    // FFT magnitudes are perceptually lifted to keep quiet music responsive.
    this.acceptBands({
      bass: Math.sqrt(bass),
      mid: Math.sqrt(mid) * 1.35,
      high: Math.sqrt(high) * 1.8,
      rms: Math.sqrt(average(normalized, bin(20), bin(12000))),
    }, this.mono);
    this.lastInputAt = performance.now();
  }

  update(dt, elapsed) {
    this.audioTime += dt;
    this.readWebAudio();
    const recentInput = performance.now() - this.lastInputAt < 500;
    const idle = !this.reactive || (!recentInput && !['demo', 'file', 'microphone'].includes(this.mode));
    const targets = idle ? {
      bass: 0.09 + 0.025 * Math.sin(elapsed * 0.9),
      mid: 0.055 + 0.02 * Math.sin(elapsed * 0.53),
      high: 0.025,
      rms: 0.06,
    } : this.raw;

    for (const band of ['bass', 'mid', 'high', 'rms']) {
      const agc = idle ? clamp01(targets[band]) : this.gains[band].apply(targets[band], dt);
      const current = this.values[band];
      const tau = agc > current
        ? (band === 'high' ? 0.016 : 0.03)
        : (band === 'bass' ? 0.12 : 0.2);
      this.values[band] += (agc - current) * (1 - Math.exp(-dt / tau));
    }

    // Beat grid (falls back to pure onset pulses when confidence is low).
    this.beatTracker.estimate(this.audioTime);
    const grid = this.beatLockEnabled && !idle
      ? this.beatTracker.update(this.audioTime, dt)
      : { beat: 0, bar: 0, phase: 0 };
    this.values.bpm = this.beatTracker.confidence >= 0.3 ? this.beatTracker.bpm : 0;
    this.values.beatConfidence = this.beatTracker.confidence;
    this.values.beatPhase = grid.phase;

    const decay = (key, rate) => {
      this.values[key] = Math.max(this.values[key] * Math.exp(-dt * rate), this.pending[key] || 0);
      this.pending[key] = 0;
    };
    decay('pulse', 5.5);
    decay('kick', 6.5);
    decay('snare', 7);
    decay('hat', 9);
    this.values.beat = Math.max(this.values.beat * Math.exp(-dt * 7), grid.beat);
    this.values.bar = Math.max(this.values.bar * Math.exp(-dt * 4), grid.bar);

    // Slow musical energy for section-level response (drops, breakdowns).
    const energyTarget = idle ? 0.06 : this.values.rms;
    this.values.energy += (energyTarget - this.values.energy) * (1 - Math.exp(-dt / 1.2));
    return this.values;
  }
}
