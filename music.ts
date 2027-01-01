const b = document.getElementById("sound")!;
let ctx: AudioContext | undefined,
  gain: GainNode | undefined,
  muted = false,
  started = false;
try {
  muted = localStorage.mute === "yes";
} catch {}
function ensureContext() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
function sync() {
  b.textContent = muted ? "♫ Off" : "♫ On";
  b.setAttribute("aria-pressed", String(!muted));
  if (!ctx || !gain) return;
  if (document.hidden || muted) void ctx.suspend();
  else {
    void ctx.resume();
    gain.gain.setTargetAtTime(0.095, ctx.currentTime, 0.65);
  }
}
async function start() {
  if (muted || started) return;
  started = true;
  try {
    const audio = ensureContext();
    gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(audio.destination);
    await audio.resume();
    let src = audio.createBufferSource(),
      buf = await audio.decodeAudioData(
        await (await fetch("./castle-loop.mp3")).arrayBuffer(),
      );
    src.buffer = buf;
    src.loop = true;
    src.loopStart = buf.duration > 60.025 ? 1105 / 44100 : 0;
    src.loopEnd = src.loopStart + 60;
    src.connect(gain);
    src.start(0, src.loopStart);
    sync();
  } catch {
    started = false;
    b.textContent = "♫ Off";
    b.setAttribute("aria-pressed", "false");
  }
}
b.onclick = () => {
  muted = !muted;
  try {
    localStorage.mute = muted ? "yes" : "no";
  } catch {}
  sync();
  start();
};
document.addEventListener("click", (e) => {
  if (e.target !== b) start();
});
document.addEventListener("visibilitychange", sync);
sync();

export function sfx(kind: "seal" | "save" | "reveal" | "ink" | "fold" | "stamp") {
  if (muted || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const audio = ensureContext();
    const t = audio.currentTime;
    if (kind === "ink" || kind === "fold") {
      const len = Math.floor(audio.sampleRate * (kind === "ink" ? 0.14 : 0.24));
      const buf = audio.createBuffer(1, len, audio.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * (kind === "ink" ? 0.35 : 0.5);
      }
      const src = audio.createBufferSource();
      src.buffer = buf;
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(kind === "ink" ? 2400 : 820, t);
      filter.Q.setValueAtTime(kind === "ink" ? 2.4 : 0.9, t);
      const env = audio.createGain();
      env.gain.setValueAtTime(kind === "ink" ? 0.045 : 0.065, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + (kind === "ink" ? 0.14 : 0.24));
      src.connect(filter);
      filter.connect(env);
      env.connect(audio.destination);
      src.start(t);
      return;
    }
    if (kind === "stamp") {
      const osc = audio.createOscillator(),
        env = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
      env.gain.setValueAtTime(0.11, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(env);
      env.connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.19);
      return;
    }
    const osc = audio.createOscillator(),
      env = audio.createGain();
    osc.connect(env);
    env.connect(audio.destination);
    if (kind === "save") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(780, t + 0.09);
      env.gain.setValueAtTime(0.06, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.start(t);
      osc.stop(t + 0.15);
    } else if (kind === "seal") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.22);
      env.gain.setValueAtTime(0.08, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.start(t);
      osc.stop(t + 0.26);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(392, t);
      osc.frequency.setValueAtTime(494, t + 0.1);
      osc.frequency.setValueAtTime(587, t + 0.2);
      env.gain.setValueAtTime(0.06, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.start(t);
      osc.stop(t + 0.44);
    }
  } catch {}
}
