class RetroSfx {
  private ctx: AudioContext | null = null;
  muted = false;
  volume = 0.7; // 0.0 - 1.0

  private getContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null;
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
    duration: number,
    type: OscillatorType = 'square',
    baseVolume = 0.06
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const scaledVolume = Math.max(0.001, baseVolume * this.volume);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(scaledVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playPlace() {
    this.playTone(280, 520, 0.09, 'square', 0.05);
  }

  playUpgrade() {
    this.playTone(440, 880, 0.14, 'triangle', 0.07);
  }

  playShoot(shape: 'single' | 'circle' | 'line' | 'cone') {
    if (shape === 'line') {
      this.playTone(920, 260, 0.12, 'sawtooth', 0.05);
    } else if (shape === 'cone') {
      this.playTone(540, 220, 0.08, 'triangle', 0.05);
    } else if (shape === 'circle') {
      this.playTone(320, 140, 0.11, 'square', 0.045);
    } else {
      this.playTone(620, 340, 0.06, 'square', 0.035);
    }
  }

  playWaveClear() {
    this.playTone(523, 659, 0.1, 'square', 0.06);
    setTimeout(() => this.playTone(659, 784, 0.14, 'square', 0.06), 90);
  }

  playSummon(isMythic: boolean) {
    if (isMythic) {
      this.playTone(523, 1046, 0.25, 'triangle', 0.08);
    } else {
      this.playTone(392, 659, 0.15, 'square', 0.06);
    }
  }
}

export const sfx = new RetroSfx();
