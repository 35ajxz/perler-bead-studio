// WebAudio 实时程序化音效与环境音乐引擎（零外部音频资源）

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.ambGain = null;
    this.reverb = null;
    this.noiseBuffer = null;

    this.settings = {
      sfxVolume: 0.75,
      musicVolume: 0.35,
      ambienceVolume: 0.35,
      muted: false,
    };

    // 持续音效节点
    this._sizzleGain = null;
    this._sizzleFilter = null;
    this._ambMode = null;
    this._ambStoppers = [];
    this._musicTimer = null;
    this._birdTimer = null;
  }

  /** 用户首次点击手势时创建并解锁 AudioContext */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.settings.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.ambGain = this.ctx.createGain();

      // 1.2s 程序化轻混响
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this._createImpulseResponse(1.2);
      const revSend = this.ctx.createGain();
      revSend.gain.value = 0.24;
      this.reverb.connect(revSend);
      revSend.connect(this.master);

      this.sfxGain.connect(this.master);
      this.sfxGain.connect(this.reverb);
      this.musicGain.connect(this.master);
      this.musicGain.connect(this.reverb);
      this.ambGain.connect(this.master);

      // 共享白噪声缓冲
      this.noiseBuffer = this._createNoiseBuffer(2.5);
      this._initSizzleNode();
      this.applySettings(this.settings);
      this._startMusicBox();
      this.setAmbience(this._ambMode || 'afternoon');
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  applySettings(s) {
    this.settings = { ...this.settings, ...s };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 0.9, t, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, t, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.45, t, 0.06);
    this.ambGain.gain.setTargetAtTime(this.settings.ambienceVolume * 0.32, t, 0.08);
  }

  _createImpulseResponse(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
      }
    }
    return buf;
  }

  _createNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _ready() {
    return this.ctx && this.ctx.state === 'running' && !this.settings.muted;
  }

  /** 豆子落板"嗒"声（两脉冲带通噪声 + 清脆 ping） */
  beadClick(pitchVar = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pitch = pitchVar * (0.86 + Math.random() * 0.28);

    // 噪声双击
    [0, 0.012].forEach((offset, k) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (3400 + Math.random() * 1400) * pitch;
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      const peak = k === 0 ? 0.26 : 0.14;
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(peak, now + offset + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.014);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now + offset);
      src.stop(now + offset + 0.02);
    });

    // 清脆塑料正弦 ping
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3200 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(2400 * pitch, now + 0.032);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.08, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.04);

    if (navigator.vibrate) {
      try {
        navigator.vibrate(8);
      } catch {
        // 忽略
      }
    }
  }

  /** 镊子金属轻"叮" */
  tweezers() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(5600 + Math.random() * 500, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** 豆板/收纳盒塑料咔嗒 */
  snap() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** 倒豆哗啦流 */
  pour(duration = 1.0) {
    if (!this._ready()) return;
    const count = Math.floor(duration * 26);
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const delay = (u * duration + (Math.random() - 0.5) * 0.04) * 1000;
      const density = Math.sin(u * Math.PI);
      if (Math.random() < 0.35 + density * 0.65) {
        setTimeout(() => this.beadClick(0.9 + Math.random() * 0.35), Math.max(0, delay));
      }
    }
  }

  /** 摇豆沙沙声 */
  shake(intensity = 0.7) {
    if (!this._ready()) return;
    const n = Math.max(2, Math.floor(intensity * 5));
    for (let i = 0; i < n; i++) {
      setTimeout(() => this.beadClick(1.05 + Math.random() * 0.25), i * 26 + Math.random() * 14);
    }
  }

  /** 豆子弹开滚动声 */
  roll() {
    if (!this._ready()) return;
    const delays = [0, 75, 165, 275, 410];
    delays.forEach((d, idx) => {
      setTimeout(() => this.beadClick(0.8 + idx * 0.05), d);
    });
  }

  /** 旋钮棘轮咔哒 */
  dial() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.03);
  }

  /** 温控到达 / 完成轻柔"叮" */
  ding(high = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const freqs = high ? [1046.5, 1567.98] : [880, 1320];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14 / (i + 1), now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.04);
      osc.stop(now + 1.0);
    });
  }

  /** 关熨斗小彩蛋 */
  safeChime() {
    if (!this._ready()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const now = this.ctx.currentTime + i * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.55);
    });
  }

  /** 蒸汽喷射 whoosh */
  steam(duration = 0.55) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2200, now);
    hp.frequency.exponentialRampToValueAtTime(900, now + duration);
    hp.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  /** 纸张沙沙声 */
  paper(strength = 0.5) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800 + Math.random() * 900;
    const g = this.ctx.createGain();
    const peak = Math.min(0.22, 0.08 + strength * 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2);
    src.stop(now + 0.24);
  }

  /** 撕烫纸细碎声 */
  peel(speed = 0.6) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600 + Math.random() * 1200;
    bp.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.14, 0.05 + speed * 0.08), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.5);
    src.stop(now + 0.07);
  }

  /** 重书压下"咚"声 */
  bookThud() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
    this.paper(0.35);
  }

  _initSizzleNode() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600;
    bp.Q.value = 0.85;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start();
    this._sizzleGain = g;
    this._sizzleFilter = bp;
  }

  /** 持续熨烫滋滋声（0..1 强度） */
  setSizzle(level) {
    if (!this.ctx || !this._sizzleGain) return;
    const clamped = this._ready() ? Math.max(0, Math.min(1, level)) : 0;
    const now = this.ctx.currentTime;
    this._sizzleGain.gain.setTargetAtTime(clamped * 0.16, now, 0.06);
    this._sizzleFilter.frequency.setTargetAtTime(1100 + clamped * 1400, now, 0.08);
  }

  /** 环境声切换：清晨鸟鸣 / 午后室内轻风 / 夜晚窗外雨声 */
  setAmbience(mode) {
    this._ambMode = mode;
    if (!this.ctx) return;
    for (const stop of this._ambStoppers) stop();
    this._ambStoppers = [];
    if (this._birdTimer) {
      clearInterval(this._birdTimer);
      this._birdTimer = null;
    }

    // 低音室内暖底噪（棕噪声模拟）
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = mode === 'night' ? 'bandpass' : 'lowpass';
    lp.frequency.value = mode === 'night' ? 920 : 280;
    const g = this.ctx.createGain();
    g.gain.value = mode === 'night' ? 0.16 : 0.05;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambGain);
    src.start();
    this._ambStoppers.push(() => {
      try {
        src.stop();
      } catch {
        // 忽略
      }
    });

    // 清晨偶尔鸟鸣
    if (mode === 'morning') {
      this._birdTimer = setInterval(() => {
        if (!this._ready() || Math.random() > 0.5) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const base = 2400 + Math.random() * 900;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(base * 0.96, now + 0.22);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.0001, now);
        og.gain.linearRampToValueAtTime(0.04, now + 0.03);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(og);
        og.connect(this.ambGain);
        osc.start(now);
        osc.stop(now + 0.26);
      }, 3600);
    }
  }

  /** 生成式温柔八音盒（五声音阶慢速旋律） */
  _startMusicBox() {
    if (this._musicTimer) clearInterval(this._musicTimer);
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    let last = 2;
    this._musicTimer = setInterval(() => {
      if (!this._ready() || this.settings.musicVolume <= 0.01) return;
      if (Math.random() < 0.36) return;
      const step = Math.floor(Math.random() * 3) - 1;
      last = Math.max(0, Math.min(scale.length - 1, last + step));
      const freq = scale[last];
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 1.45);
    }, 950);
  }
}
