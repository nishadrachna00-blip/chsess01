class SoundManager {
  enabled = true;
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'triangle', volume = 0.09, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playMove() {
    this.playTone(230, 0.065, 'triangle', 0.1);
  }

  playCapture() {
    this.playTone(170, 0.09, 'sawtooth', 0.08);
    this.playTone(110, 0.07, 'triangle', 0.1, 0.02);
  }

  playCastle() {
    this.playTone(220, 0.06, 'triangle', 0.09, 0);
    this.playTone(270, 0.065, 'triangle', 0.09, 0.07);
  }

  playCheck() {
    this.playTone(420, 0.09, 'sine', 0.09, 0);
    this.playTone(540, 0.11, 'sine', 0.07, 0.05);
  }

  playGameEnd() {
    this.playTone(330, 0.14, 'triangle', 0.08, 0);
    this.playTone(440, 0.18, 'triangle', 0.08, 0.11);
  }
}

export const soundManager = new SoundManager();
