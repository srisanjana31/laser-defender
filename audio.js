/* Procedural Web Audio API sound engine for Laser Defender */
(function () {
  const MUTE_KEY = "laser_defender_muted_v1";

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.muted = this._loadMuted();
    }

    _loadMuted() {
      try {
        return localStorage.getItem(MUTE_KEY) === "1";
      } catch {
        return false;
      }
    }

    _saveMuted() {
      try {
        localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.32;
        this.masterGain.connect(this.ctx.destination);
        this._buildNoiseBuffer();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    _buildNoiseBuffer() {
      const length = this.ctx.sampleRate * 1.2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this._saveMuted();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.32, this.ctx.currentTime, 0.02);
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    _ready() {
      return Boolean(this.ctx && this.masterGain && !this.muted && this.ctx.state === "running");
    }

    playLaser(isSpread = false, isRapid = false) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = isSpread ? "sawtooth" : "triangle";
      const baseFreq = isRapid ? 960 : 780;
      const jitter = (Math.random() - 0.5) * 90;
      osc.frequency.setValueAtTime(baseFreq + jitter, t);
      osc.frequency.exponentialRampToValueAtTime(isSpread ? 160 : 210, t + 0.095);

      gain.gain.setValueAtTime(isSpread ? 0.14 : 0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    }

    playEnemyShot() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(340 + Math.random() * 60, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.12);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.13);
    }

    playHit() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280 + Math.random() * 80, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.05);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.06);
    }

    playExplosion(size = "small") {
      if (!this._ready() || !this.noiseBuffer) return;
      const t = this.ctx.currentTime;
      const duration = size === "boss" ? 0.95 : size === "large" ? 0.45 : 0.24;
      const vol = size === "boss" ? 0.52 : size === "large" ? 0.34 : 0.22;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(size === "boss" ? 900 : 1400, t);
      filter.frequency.exponentialRampToValueAtTime(110, t + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + duration + 0.02);

      // Sub punch
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(size === "boss" ? 130 : 160, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + duration * 0.85);
      subGain.gain.setValueAtTime(vol * 0.75, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.85);
      sub.connect(subGain);
      subGain.connect(this.masterGain);
      sub.start(t);
      sub.stop(t + duration);
    }

    playPlayerHit(shielded = false) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      if (shielded) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(640, t);
        osc.frequency.exponentialRampToValueAtTime(240, t + 0.22);
        gain.gain.setValueAtTime(0.28, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.25);
        return;
      }
      this.playExplosion("large");
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.36);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    }

    playPowerUp() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = t + i * 0.05;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 0.17);
      });
    }

    playEMP() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.68);
      gain.gain.setValueAtTime(0.36, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(160, t + 0.7);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.74);
    }

    playWaveBanner(isBoss = false) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      if (isBoss) {
        for (let i = 0; i < 2; i++) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const s = t + i * 0.28;
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(220, s);
          osc.frequency.linearRampToValueAtTime(140, s + 0.24);
          gain.gain.setValueAtTime(0.2, s);
          gain.gain.exponentialRampToValueAtTime(0.001, s + 0.26);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(s);
          osc.stop(s + 0.27);
        }
        return;
      }
      const notes = [392, 523.25, 659.25];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const s = t + i * 0.08;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, s);
        gain.gain.setValueAtTime(0.14, s);
        gain.gain.exponentialRampToValueAtTime(0.001, s + 0.25);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(s);
        osc.stop(s + 0.26);
      });
    }

    playGameOver() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const notes = [392, 329.63, 261.63, 196];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const s = t + i * 0.14;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, s);
        gain.gain.setValueAtTime(0.2, s);
        gain.gain.exponentialRampToValueAtTime(0.001, s + 0.34);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(s);
        osc.stop(s + 0.35);
      });
    }

    playClick() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(760, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.05);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  window.SoundEngine = SoundEngine;
})();
