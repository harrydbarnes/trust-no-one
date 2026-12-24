const b = document.getElementById("sound")!;
let ctx: AudioContext,
  gain: GainNode,
  muted = localStorage.mute === "yes",
  started = false;
function sync() {
  b.textContent = muted ? "♫ Off" : "♫ On";
  b.setAttribute("aria-pressed", String(!muted));
  if (!ctx) return;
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
    ctx = new AudioContext();
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    await ctx.resume();
    let src = ctx.createBufferSource(),
      buf = await ctx.decodeAudioData(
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
    b.textContent = "Retry music";
  }
}
b.onclick = () => {
  muted = !muted;
  localStorage.mute = muted ? "yes" : "no";
  sync();
  start();
};
document.addEventListener("click", (e) => {
  if (e.target !== b) start();
});
document.addEventListener("visibilitychange", sync);
sync();

export function sfx(kind: "seal" | "save" | "reveal") {
  if (muted || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const audio = ctx || new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const osc = audio.createOscillator(),
      env = audio.createGain(),
      t = audio.currentTime;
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
