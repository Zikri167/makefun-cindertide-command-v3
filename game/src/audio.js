// Synthesized WebAudio: no assets, everything is oscillators + noise.
let ctx = null, muted = false;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.12, slide = 0) {
  if (muted) return; const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  select: () => tone(660, 0.08, "triangle", 0.08),
  step: () => tone(220, 0.06, "triangle", 0.05, -60),
  hit: () => { tone(160, 0.16, "sawtooth", 0.14, -90); tone(90, 0.2, "square", 0.08, -40); },
  crit: () => { tone(880, 0.22, "sawtooth", 0.14, 520); tone(140, 0.3, "square", 0.12, -80); },
  miss: () => tone(420, 0.14, "sine", 0.07, 240),
  heal: () => { tone(523, 0.18, "sine", 0.1); setTimeout(() => tone(784, 0.24, "sine", 0.1), 90); },
  banner: () => { tone(392, 0.2, "triangle", 0.12); setTimeout(() => tone(587, 0.3, "triangle", 0.12), 110); },
  nova: () => tone(110, 0.45, "sawtooth", 0.16, 300),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.13), i * 140)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.12), i * 170)),
};
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
