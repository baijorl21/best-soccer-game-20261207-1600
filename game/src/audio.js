// Synthesised match sounds (whistle, kick, crowd swell) — no audio files.
let ctx = null;
export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === "suspended") ctx.resume();
}
function tone(freq, dur, type = "sine", gain = 0.08, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
function noise(dur, gain = 0.12, freq = 900) {
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination); src.start();
}
export const sfx = {
  kick(power = 0.5) { tone(120 + power * 60, 0.12, "sine", 0.14, -70); noise(0.06, 0.05, 500); },
  pass() { tone(180, 0.08, "sine", 0.07, -60); },
  whistle(long = false) { for (let i = 0; i < (long ? 3 : 1); i++) setTimeout(() => tone(2350, long ? 0.32 : 0.18, "square", 0.03), i * 260); },
  goal() { noise(1.4, 0.20, 1100); [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, "triangle", 0.09), i * 130)); },
  save() { noise(0.25, 0.10, 700); tone(220, 0.15, "triangle", 0.06); },
  tackle() { noise(0.12, 0.09, 350); },
};
