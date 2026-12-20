"use strict";

const DynamoAudio = {
  ctx: null,
  enabled: true,
  ensure() {
    if (!this.enabled || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  play(freq, dur, type = "triangle", gainVal = 0.06) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  sfx(kind) {
    if (!this.enabled) return;
    if (kind === "transfer") this.play(660, 0.1, "sine", 0.07);
    else if (kind === "torque") this.play(210, 0.16, "sawtooth", 0.08);
    else if (kind === "counter") this.play(520, 0.08, "triangle", 0.06);
    else if (kind === "lose") this.play(130, 0.3, "sawtooth", 0.1);
    else if (kind === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.play(f, 0.14, "triangle", 0.07), i * 80));
  },
};

if (typeof window !== "undefined") window.DynamoAudio = DynamoAudio;
if (typeof module !== "undefined" && module.exports) module.exports = DynamoAudio;
