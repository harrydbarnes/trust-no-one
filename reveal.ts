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
  let index = 0;
  let paused = false;
  let timer: ReturnType<typeof setTimeout>;
  function stop() {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
  }
  function finish() {
    stop();
    if (!stage.isConnected) return;
    const focus = stage.contains(document.activeElement);
    stage.remove();
    report.hidden = false;
    const total = report.querySelector<HTMLElement>("[data-total]")!;
    total.dataset.count = total.dataset.total;
    total.replaceWith(total.cloneNode(true));
    if (focus) report.focus({ preventScroll: true });
    if (window.scrollY) scrollTo(0, 0);
  }
  function schedule() {
    clearTimeout(timer);
    if (paused || document.hidden) return;
    timer = setTimeout(next, Number(slides[index].dataset.ms));
  }
  function visibility() {
    if (document.hidden) clearTimeout(timer);
    else schedule();
  }
  function show() {
    slides.forEach((el,i) => el.hidden = i !== index);
    position.textContent = (index + 1) + " / " + slides.length;
    advance.textContent = index === slides.length - 1 ? "See my score" : "Next";
    schedule();
  }
  function next() {
    if (++index === slides.length) finish();
    else show();
  }
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? "Resume" : "Pause";
    stage.classList.toggle("paused", paused);
    schedule();
  };
  advance.onclick = next;
  skip.onclick = finish;
  document.addEventListener("visibilitychange", visibility);
  report.hidden = true;
  stage.hidden = false;
  show();
  return stop;
}
