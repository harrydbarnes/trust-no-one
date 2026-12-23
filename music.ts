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
