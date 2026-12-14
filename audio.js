/**
 * 蘇繡風．江南田園 — Web Audio 懷舊音效與配樂合成引擎
 * 包含：
 * 1. 古箏五聲音階撥弦（Guzheng）
 * 2. 原聲吉他柔和分解和弦（Acoustic Guitar）
 * 3. 柔和木質打擊樂（Soft Percussion）
 * 4. 淡淡田野蟲鳴（Field Crickets）
 * 5. 布料摩擦聲、絲線拉過聲、輕柔穿針聲（Embroidery ASMR）
 */

class EmbroideryAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.isPlaying = false;
    this.musicEnabled = true;
    this.sfxEnabled = true;

    this.musicTimer = null;
    this.ambienceTimer = null;
    this.stepIndex = 0;

    // D 大調五聲音階（古箏）
    this.guzhengScale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];

    // 懷舊原聲吉他和弦進行：Dmaj7 -> Bm7 -> Gmaj7 -> A6
    this.guitarChords = [
      [146.83, 220.0, 277.18, 369.99],
      [123.47, 185.0, 246.94, 293.66],
      [98.0, 196.0, 246.94, 369.99],
      [110.0, 164.81, 220.0, 329.63]
    ];
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.78;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.72 : 0;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxEnabled ? 0.82 : 0;
    this.sfxGain.connect(this.masterGain);

    // 預先建立 2 秒粉紅噪音緩衝，供布料摩擦與絲線聲使用
    const length = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }
  }

  async toggle() {
    this.init();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  start() {
    this.init();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.stepIndex = 0;

    // 立即播一聲輕柔拉線與古箏起音
    if (this.sfxEnabled) this.playSilkPull(0.5);
    if (this.musicEnabled) this.playGuzhengNote(587.33, 0.22);

    // 主配樂節拍（約 68 BPM，每 440ms 一拍半）
    this.musicTimer = setInterval(() => {
      if (!this.isPlaying) return;
      this.scheduleMusicStep();
    }, 460);

    // 環境與手工音效排程
    this.ambienceTimer = setInterval(() => {
      if (!this.isPlaying || !this.sfxEnabled) return;
      const r = Math.random();
      if (r < 0.36) {
        this.playCricketChirp();
      } else if (r < 0.62) {
        this.playClothRustle(0.35 + Math.random() * 0.25);
      } else if (r < 0.84) {
        this.playSilkPull(0.32 + Math.random() * 0.22);
      } else {
        this.playNeedleStitch(0.35);
      }
    }, 2400);
  }

  stop() {
    this.isPlaying = false;
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (this.ambienceTimer) clearInterval(this.ambienceTimer);
    this.musicTimer = null;
    this.ambienceTimer = null;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.72 : 0, this.ctx.currentTime, 0.15);
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.82 : 0, this.ctx.currentTime, 0.15);
    }
  }

  scheduleMusicStep() {
    const step = this.stepIndex % 16;
    const bar = Math.floor(this.stepIndex / 8) % this.guitarChords.length;
    const chord = this.guitarChords[bar];

    // 原聲吉他分解和弦
    const arpOrder = [0, 1, 2, 3, 2, 1, 3, 2];
    const guitarFreq = chord[arpOrder[step % 8]];
    if (step % 2 === 0 || step % 8 === 5) {
      this.playGuitarNote(guitarFreq, step % 8 === 0 ? 0.2 : 0.13);
    }

    // 古箏懷舊旋律（疏朗留白）
    const guzhengPattern = [4, -1, 5, -1, 7, 5, -1, 4, 3, -1, 4, 5, -1, 2, 3, -1];
    const noteIdx = guzhengPattern[step];
    if (noteIdx >= 0 && Math.random() > 0.12) {
      const jitterIdx = Math.random() < 0.18 ? Math.min(this.guzhengScale.length - 1, noteIdx + 1) : noteIdx;
      this.playGuzhengNote(this.guzhengScale[jitterIdx], 0.19);
    }

    // 柔和打擊樂（木質輕敲 + 溫柔手鼓）
    if (step % 8 === 0) {
      this.playSoftDrum(0.24);
    } else if (step % 8 === 4) {
      this.playWoodTap(0.11);
    } else if (step % 8 === 6 && Math.random() < 0.5) {
      this.playWoodTap(0.07);
    }

    this.stepIndex++;
  }

  // 古箏撥弦音色
  playGuzhengNote(freq, volume = 0.2) {
    if (!this.ctx || !this.musicEnabled) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = "triangle";
    osc2.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.002, now);
    // 細微揉弦滑音
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.004, now + 0.18);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.55);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(freq * 5.2, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.6, now + 1.8);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.5);
    osc2.stop(now + 2.5);
  }

  // 原聲木吉他溫暖音色
  playGuitarNote(freq, volume = 0.16) {
    if (!this.ctx || !this.musicEnabled) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(freq * 3.4, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 1.1);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.7);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(now);
    osc.stop(now + 1.8);
  }

  // 柔和低音手鼓
  playSoftDrum(volume = 0.22) {
    if (!this.ctx || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(56, now + 0.16);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  // 柔和木質敲擊
  playWoodTap(volume = 0.1) {
    if (!this.ctx || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // 柔軟的布料摩擦聲
  playClothRustle(volume = 0.35) {
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.linearRampToValueAtTime(1450, now + 0.22);
    filter.frequency.linearRampToValueAtTime(820, now + 0.48);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.24, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.8, 0.6);
  }

  // 絲線被拉過亞麻布的聲音
  playSilkPull(volume = 0.4) {
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(3800, now + 0.32);
    filter.Q.value = 4.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 1.1, 0.45);
  }

  // 輕柔穿針聲（點擊畫布時即時觸發）
  playNeedleStitch(volume = 0.48) {
    this.init();
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.sfxEnabled) return;

    const now = this.ctx.currentTime;
    // 細小清脆的針尖穿布瞬態
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2600, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.032);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.14, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);

    // 緊接著一小段絲線滑過布面
    setTimeout(() => this.playSilkPull(volume * 0.85), 55);
  }

  // 淡淡的田野蟲鳴
  playCricketChirp() {
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const baseFreq = 3950 + Math.random() * 380;

    for (let i = 0; i < 3; i++) {
      const start = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.018, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + 0.085);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.09);
    }
  }
}
