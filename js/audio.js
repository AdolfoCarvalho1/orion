/* ÓRION — motor de áudio sintetizado (Web Audio, sem assets) */
(function () {
  'use strict';

  var JV = window.JV;

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.muted = JV.storage.get('orion.muted', '0') === '1';
    this.musicOn = false;
    this.intensity = 0;
    this.step = 0;
    this.nextStepTime = 0;
    this.timer = null;
    this._lastSfx = {};
    this._padIndex = 0;
  }

  AudioEngine.prototype.ensure = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') { this.ctx.resume(); }
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      var ctx = this.ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.62;

      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 22;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.22;

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0.0;

      this.musicGain.connect(this.master);
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this._makeNoise();
      return true;
    } catch (e) {
      this.ctx = null;
      return false;
    }
  };

  AudioEngine.prototype._makeNoise = function () {
    var ctx = this.ctx;
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  };

  AudioEngine.prototype.resume = function () {
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
  };

  AudioEngine.prototype.setMuted = function (muted) {
    this.muted = !!muted;
    JV.storage.set('orion.muted', this.muted ? '1' : '0');
    if (!this.ctx) return;
    var t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.62, t, 0.04);
  };

  AudioEngine.prototype.toggleMute = function () {
    this.setMuted(!this.muted);
    return this.muted;
  };

  AudioEngine.prototype.now = function () { return this.ctx ? this.ctx.currentTime : 0; };

  AudioEngine.prototype._throttle = function (name, ms) {
    var t = performance.now();
    if (this._lastSfx[name] && t - this._lastSfx[name] < ms) return false;
    this._lastSfx[name] = t;
    return true;
  };

  AudioEngine.prototype.tone = function (o) {
    if (!this.ctx || this.muted) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.15;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var filter = null;

    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.freq || 440), t0);
    if (o.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + (o.slide || dur));
    }
    if (o.detune) osc.detune.value = o.detune;

    if (o.filter) {
      filter = ctx.createBiquadFilter();
      filter.type = o.filter.type || 'lowpass';
      filter.frequency.setValueAtTime(o.filter.freq || 1200, t0);
      if (o.filter.freqEnd) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, o.filter.freqEnd), t0 + dur);
      }
      filter.Q.value = o.filter.q || 0.8;
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain || 0.08), t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    var out = gain;
    if (o.pan !== undefined && ctx.createStereoPanner) {
      var panner = ctx.createStereoPanner();
      panner.pan.value = JV.clamp(o.pan, -1, 1);
      gain.connect(panner);
      out = panner;
    }
    if (o.bus === 'music' && this.musicGain) out.connect(this.musicGain);
    else out.connect(this.master);

    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    osc.onended = function () { try { osc.disconnect(); gain.disconnect(); if (filter) filter.disconnect(); } catch (e) {} };
  };

  AudioEngine.prototype.noise = function (o) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.3;
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    var filter = ctx.createBiquadFilter();
    filter.type = o.type || 'lowpass';
    filter.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, o.freqEnd), t0 + dur);
    filter.Q.value = o.q || 0.7;

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain || 0.1), t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    if (o.bus === 'music' && this.musicGain) gain.connect(this.musicGain);
    else gain.connect(this.master);

    src.start(t0);
    src.stop(t0 + dur + 0.02);
    src.onended = function () { try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {} };
  };

  /* ---------- efeitos ---------- */

  AudioEngine.prototype.sfx = function (name) {
    if (!this.ctx || this.muted) return;
    var base, jitter;

    switch (name) {
      case 'laser':
        if (!this._throttle('laser', 45)) return;
        jitter = JV.rand(0.92, 1.08);
        this.tone({ type: 'sawtooth', freq: 980 * jitter, freqEnd: 240 * jitter, dur: 0.09, gain: 0.035, filter: { type: 'bandpass', freq: 1500, q: 2.2 } });
        this.tone({ type: 'square', freq: 1800 * jitter, freqEnd: 600, dur: 0.05, gain: 0.012 });
        break;
      case 'missile':
        if (!this._throttle('missile', 90)) return;
        this.noise({ dur: 0.34, gain: 0.14, freq: 1600, freqEnd: 180, type: 'lowpass' });
        this.tone({ type: 'sawtooth', freq: 190, freqEnd: 55, dur: 0.3, gain: 0.07 });
        break;
      case 'plasma':
        if (!this._throttle('plasma', 70)) return;
        this.tone({ type: 'sine', freq: 220, freqEnd: 520, dur: 0.24, gain: 0.08 });
        this.noise({ dur: 0.18, gain: 0.06, freq: 900, freqEnd: 240, type: 'lowpass' });
        break;
      case 'arc':
        if (!this._throttle('arc', 55)) return;
        this.noise({ dur: 0.12, gain: 0.11, freq: 4200, freqEnd: 900, type: 'highpass' });
        this.tone({ type: 'square', freq: 1400, freqEnd: 280, dur: 0.09, gain: 0.035 });
        break;
      case 'explosion':
        if (!this._throttle('explosion', 55)) return;
        this.noise({ dur: JV.rand(0.42, 0.8), gain: 0.16, freq: 1100, freqEnd: 70, type: 'lowpass' });
        this.tone({ type: 'sine', freq: 120, freqEnd: 32, dur: 0.42, gain: 0.11 });
        break;
      case 'bigExplosion':
        this.noise({ dur: 1.4, gain: 0.24, freq: 900, freqEnd: 50 });
        this.tone({ type: 'sine', freq: 90, freqEnd: 22, dur: 1.2, gain: 0.2 });
        this.tone({ type: 'sawtooth', freq: 220, freqEnd: 30, dur: 0.9, gain: 0.06, filter: { type: 'lowpass', freq: 600, freqEnd: 90 } });
        break;
      case 'hit':
        if (!this._throttle('hit', 35)) return;
        this.tone({ type: 'square', freq: JV.rand(240, 300), freqEnd: 120, dur: 0.055, gain: 0.018 });
        break;
      case 'shieldHit':
        if (!this._throttle('shieldHit', 70)) return;
        this.tone({ type: 'sine', freq: 620, freqEnd: 240, dur: 0.3, gain: 0.075 });
        this.noise({ dur: 0.18, gain: 0.05, freq: 3400, type: 'highpass' });
        break;
      case 'hullHit':
        this.noise({ dur: 0.3, gain: 0.14, freq: 520, freqEnd: 90 });
        this.tone({ type: 'sawtooth', freq: 160, freqEnd: 48, dur: 0.3, gain: 0.07 });
        break;
      case 'pickup':
        [660, 880, 1320].forEach(function (f, i) {
          this.tone({ type: 'triangle', freq: f, dur: 0.11, gain: 0.05, delay: i * 0.055 });
        }, this);
        break;
      case 'alert':
        this.tone({ type: 'square', freq: 720, dur: 0.08, gain: 0.035 });
        this.tone({ type: 'square', freq: 960, dur: 0.08, gain: 0.03, delay: 0.11 });
        break;
      case 'warning':
        this.tone({ type: 'sawtooth', freq: 260, freqEnd: 200, dur: 0.5, gain: 0.05 });
        this.tone({ type: 'sawtooth', freq: 390, freqEnd: 300, dur: 0.5, gain: 0.02, delay: 0.12 });
        break;
      case 'overheat':
        this.noise({ dur: 0.55, gain: 0.07, freq: 2600, type: 'highpass' });
        this.tone({ type: 'square', freq: 300, freqEnd: 70, dur: 0.5, gain: 0.035 });
        break;
      case 'vent':
        this.noise({ dur: 0.4, gain: 0.08, freq: 5200, freqEnd: 600, type: 'bandpass', q: 0.9 });
        this.tone({ type: 'sine', freq: 900, freqEnd: 220, dur: 0.32, gain: 0.035 });
        break;
      case 'dash':
        this.noise({ dur: 0.22, gain: 0.09, freq: 900, freqEnd: 4000, type: 'bandpass', q: 1.4 });
        this.tone({ type: 'sine', freq: 260, freqEnd: 720, dur: 0.18, gain: 0.04 });
        break;
      case 'overdrive':
        this.tone({ type: 'sawtooth', freq: 160, freqEnd: 1100, dur: 0.6, gain: 0.06, filter: { type: 'bandpass', freq: 800, q: 1.2 } });
        this.noise({ dur: 0.7, gain: 0.06, freq: 400, freqEnd: 5200, type: 'bandpass' });
        break;
      case 'boss':
        this.tone({ type: 'sawtooth', freq: 110, freqEnd: 55, dur: 1.5, gain: 0.09, filter: { type: 'lowpass', freq: 700, freqEnd: 140 } });
        this.tone({ type: 'square', freq: 220, freqEnd: 110, dur: 1.5, gain: 0.018, delay: 0.2 });
        break;
      case 'waveClear':
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          this.tone({ type: 'triangle', freq: f, dur: 0.24, gain: 0.035, delay: i * 0.1 });
        }, this);
        break;
      case 'gameover':
        this.tone({ type: 'sawtooth', freq: 300, freqEnd: 42, dur: 1.7, gain: 0.075, filter: { type: 'lowpass', freq: 900, freqEnd: 80 } });
        this.noise({ dur: 1.6, gain: 0.08, freq: 700, freqEnd: 40 });
        break;
      case 'ui':
        this.tone({ type: 'square', freq: 1100, dur: 0.035, gain: 0.02 });
        break;
      case 'lock':
        this.tone({ type: 'sine', freq: 1200, dur: 0.06, gain: 0.035 });
        break;
      default: break;
    }
  };

  /* ---------- música procedural ---------- */

  AudioEngine.prototype.startMusic = function () {
    this.ensure();
    if (!this.ctx) return;
    if (this.timer) return;
    this.musicOn = true;
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    var self = this;
    this.timer = window.setInterval(function () { self._schedule(); }, 120);
    this.musicGain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 1.2);
  };

  AudioEngine.prototype.stopMusic = function (fade) {
    this.musicOn = false;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, fade || 0.4);
    }
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  };

  AudioEngine.prototype.duck = function (on) {
    if (!this.ctx || !this.musicGain) return;
    var target = on ? 0.045 : 0.16;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  };

  AudioEngine.prototype.setIntensity = function (v) {
    this.intensity = JV.clamp(v, 0, 1);
  };

  AudioEngine.prototype._schedule = function () {
    if (!this.ctx || !this.musicOn) return;
    var stepDur = 60 / 96 / 2;
    while (this.nextStepTime < this.ctx.currentTime + 0.35) {
      this._playStep(this.step, this.nextStepTime);
      this.nextStepTime += stepDur;
      this.step = (this.step + 1) % 16;
    }
  };

  AudioEngine.prototype._playStep = function (step, time) {
    var delay = Math.max(0, time - this.ctx.currentTime);
    var high = this.intensity > 0.55;
    var veryHigh = this.intensity > 0.82;

    // bumbo
    if (step === 0 || step === 6 || step === 10 || (veryHigh && step === 13)) {
      this.tone({ bus: 'music', type: 'sine', freq: 150, freqEnd: 42, dur: 0.27, gain: 0.13, delay: delay });
    }

    // chimbal
    if (step % 2 === 1) {
      this.noise({ bus: 'music', dur: 0.045, gain: 0.012 + this.intensity * 0.012, freq: 8200, type: 'highpass', delay: delay });
    }

    // baixo
    var bass = [110, 0, 0, 87.31, 0, 98, 110, 0, 82.41, 0, 87.31, 0, 98, 0, 110, 0];
    if (bass[step]) {
      this.tone({
        bus: 'music', type: 'sawtooth', freq: bass[step], freqEnd: bass[step] * 0.995,
        dur: 0.3, gain: 0.055, delay: delay,
        filter: { type: 'lowpass', freq: 320, freqEnd: 160, q: 1.1 }
      });
    }

    // arpejo
    if (step % 2 === 0) {
      var arp = [440, 523.25, 659.25, 783.99, 880, 783.99, 659.25, 523.25];
      var i = (step / 2) % 8;
      this.tone({
        bus: 'music', type: 'triangle', freq: arp[i],
        dur: 0.16, gain: 0.012 + this.intensity * 0.018, delay: delay,
        filter: { type: 'bandpass', freq: 1400 + this.intensity * 1600, q: 1.2 },
        pan: (i % 2 === 0 ? -0.28 : 0.28)
      });
    }

    // pad harmônico
    if (step === 0) {
      var chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 207.65, 246.94]];
      var chord = chords[this._padIndex % chords.length];
      this._padIndex++;
      for (var c = 0; c < chord.length; c++) {
        this.tone({
          bus: 'music', type: 'sine', freq: chord[c], dur: 2.6,
          gain: 0.012, delay: delay + c * 0.02,
          filter: { type: 'lowpass', freq: 1300 }
        });
      }
    }

    // camada de tensão no topo
    if (veryHigh && step === 8) {
      this.tone({ bus: 'music', type: 'sawtooth', freq: 1760, dur: 0.5, gain: 0.006, delay: delay, filter: { type: 'highpass', freq: 900 } });
    }
  };

  JV.Audio = new AudioEngine();
})();
