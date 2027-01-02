// The report remains the source of truth. The short introduction is disposable.
export function playReveal(root: HTMLElement) {
  const element = root.querySelector<HTMLElement>(".revealStage");
  if (!element) return;
  const stage = element;
  const report = root.querySelector<HTMLElement>(".revealReport")!;
  const slides = [...stage.querySelectorAll<HTMLElement>(".revealSlide")];
  const advance = stage.querySelector<HTMLButtonElement>(".advanceBeat")!;
  const pause = stage.querySelector<HTMLButtonElement>(".pauseBeat")!;
  const skip = stage.querySelector<HTMLButtonElement>(".skipBeats")!;
  const position = stage.querySelector<HTMLElement>(".beatPosition")!;
  const progress = stage.querySelector<HTMLElement>(".beatProgress > span");
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  let index = 0;
  let paused = false;
  let finished = false;
  let timer: ReturnType<typeof setTimeout>;
  let exitTimer: ReturnType<typeof setTimeout>;
  let remainingMs = Number(slides[0]?.dataset.ms || 4000);
  let startedAt = 0;
  function stop() {
    clearTimeout(timer);
    clearTimeout(exitTimer);
    document.removeEventListener("visibilitychange", visibility);
  }
  function revealReport(focus: boolean) {
    if (!stage.isConnected) return;
    stage.remove();
    const topBar = root.querySelector<HTMLElement>(".recapTopBar");
    if (topBar) topBar.hidden = false;
    report.hidden = false;
    if (!reduced) report.classList.add("revealReportIn");
    const total = report.querySelector<HTMLElement>("[data-total]")!;
    total.dataset.count = total.dataset.total;
    total.replaceWith(total.cloneNode(true));
    if (focus) report.focus({ preventScroll: true });
    if (window.scrollY) scrollTo(0, 0);
  }
  function finish() {
    if (finished) return;
    finished = true;
    stop();
    const focus = stage.contains(document.activeElement);
    if (reduced) {
      revealReport(focus);
      return;
    }
    stage.classList.add("revealExit");
    exitTimer = setTimeout(() => revealReport(focus), 260);
  }
  function schedule() {
    clearTimeout(timer);
    if (paused || finished || document.hidden) return;
    startedAt = Date.now();
    timer = setTimeout(next, Math.max(0, remainingMs));
  }
  function visibility() {
    if (document.hidden) {
      clearTimeout(timer);
      if (!paused && startedAt) {
        remainingMs = Math.max(0, remainingMs - (Date.now() - startedAt));
        startedAt = 0;
      }
    } else schedule();
  }
  function restartProgress(ms: number) {
    stage.style.setProperty("--beat-ms", ms + "ms");
    if (!progress) return;
    progress.style.animation = "none";
    void progress.offsetWidth;
    progress.style.animation = "";
  }
  function show() {
    const ms = Number(slides[index].dataset.ms || 4000);
    remainingMs = ms;
    slides.forEach((el, i) => {
      const active = i === index;
      el.hidden = !active;
      el.classList.toggle("isCurrent", active);
    });
    position.textContent = index + 1 + " / " + slides.length;
    advance.textContent = index === slides.length - 1 ? "See my score" : "Next";
    restartProgress(ms);
    schedule();
  }
  function next() {
    if (++index >= slides.length) finish();
    else show();
  }
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? "Resume" : "Pause";
    stage.classList.toggle("paused", paused);
    if (paused && startedAt) {
      remainingMs = Math.max(0, remainingMs - (Date.now() - startedAt));
      startedAt = 0;
    }
    schedule();
  };
  advance.onclick = next;
  skip.onclick = finish;
  document.addEventListener("visibilitychange", visibility);
  const topBar = root.querySelector<HTMLElement>(".recapTopBar");
  if (topBar) topBar.hidden = true;
  report.hidden = true;
  stage.hidden = false;
  show();
  return stop;
}
