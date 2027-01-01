import "./prediction.css";
import { writeSlate } from "./slate";
import { mountMurderLetter, type MurderLetterController } from "./letter";
// Browse privately. Only confirmation changes the regular Picks draft.
export function openPrediction(field: HTMLSelectElement, kind: "ban" | "kill",
  photo: (name: string) => string | undefined) {
  const names = [...field.options].filter(o => o.value && !o.disabled).map(o => o.value);
  if (!names.length || !field.form) return;
  let index = Math.max(0, names.indexOf(field.value));
  const ban = kind === "ban";
  const dialog = document.createElement("dialog");
  dialog.className = "predictionRoom " + (ban ? "atTable" : "inTurret");
  dialog.setAttribute("aria-labelledby","roomTitle");
  dialog.innerHTML = `
    <div class="roomView">
      <div class="roomPainting"></div>
      <div class="roomHeading">
        <div class="eyebrow">${ban ? "The Round Table" : "The turret"}</div>
        <h2 id="roomTitle">Who will be ${ban ? "banished" : "murdered"}?</h2>
      </div>
      <div class="seatRow" aria-hidden="true"></div>
      <div class="writtenPick" aria-hidden="true"></div>
    </div>
    <div class="roomActions">
      <div class="turnPick">
        <button type="button" aria-label="Previous player" class="turnLeft">‹</button>
        <div aria-live="polite" aria-atomic="true"><strong class="roomName"></strong><span class="roomCounter"></span></div>
        <button type="button" aria-label="Next player" class="turnRight">›</button>
      </div>
      <button type="button" class="primary confirmPrediction">${ban ? "Write on slate" : "Seal the letter"}</button>
      <small>Save your picks on the next screen.</small>
      <div class="quickNames" hidden></div>
      <button type="button" class="quickSwitch" aria-expanded="false">Quick list</button>
      <button type="button" class="cancelPrediction">Cancel</button>
    </div>`;
  const view = dialog.querySelector<HTMLElement>(".roomView")!;
  const row = dialog.querySelector<HTMLElement>(".seatRow")!;
  const written = dialog.querySelector<HTMLElement>(".writtenPick")!;
  const counter = dialog.querySelector<HTMLElement>(".roomCounter")!;
  const confirm = dialog.querySelector<HTMLButtonElement>(".confirmPrediction")!;
  const wrap = (i: number) => (i % names.length + names.length) % names.length;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let confirmed = false;
  const letter: MurderLetterController | null = ban ? null : mountMurderLetter(view);
  // Keep the neighbouring portraits mounted so a drag never swaps a visible image.
  const stride = ban ? .35 : .245;
  const seats = new Map<number, HTMLElement>();
  function position(seat: HTMLElement, offset: number) {
    const distance = Math.min(1, Math.abs(offset));
    const x = offset * stride / (ban ? .30 : .24) * 100;
    const y = ban ? 3 * distance : -14 * distance;
    seat.style.transform = `translate(${x - 50}%,${y}%) rotate(${offset * 4}deg) scale(${1 - distance * (ban ? .2 : .29)})`;
    seat.style.opacity = String(Math.max(0, 1 - .3 * distance - Math.max(0,Math.abs(offset)-1)));
  }
  function turn(step: number) {
    if (confirmed) return;
    if (names.length === 1) step = 0;
    index = wrap(index + step);
    row.classList.remove("dragging");
    const previous = new Map(seats);
    seats.clear();
    for (const offset of names.length === 1 ? [0] : [-2,-1,0,1,2]) {
      const existing = previous.get(offset + step);
      if (existing) {
        previous.delete(offset + step);
        seats.set(offset, existing);
        existing.dataset.offset = String(offset);
        position(existing, offset);
        continue;
      }
      const name = names[wrap(index + offset)];
      const seat = document.createElement("div");
      seat.className = "pickPortrait";
      seats.set(offset, seat);
      position(seat, offset);
      seat.textContent = name.slice(0,1);
      const url = photo(name);
      if (url) {
        const img = new Image();
        img.alt = "";
        img.draggable = false;
        img.onerror = () => img.remove();
        img.src = url;
        seat.append(img);
      }
      seat.dataset.offset = String(offset);
      row.append(seat);
    }
    previous.forEach(seat => seat.remove());
    dialog.querySelector(".roomName")!.textContent = names[index];
    written.classList.toggle("longName", names[index].length > 12);
    counter.textContent = names.length > 1 ? "Swipe · " + (index + 1) + " of " + names.length : "Last player";
  }
  const left = dialog.querySelector<HTMLButtonElement>(".turnLeft")!;
  const right = dialog.querySelector<HTMLButtonElement>(".turnRight")!;
  left.disabled = right.disabled = names.length < 2;
  left.onclick = () => turn(-1);
  right.onclick = () => turn(1);
  dialog.onkeydown = event => {
    if (list.hidden && !event.altKey && !event.metaKey && !event.ctrlKey &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      turn(event.key === "ArrowLeft" ? -1 : 1);
    }
  };
  let origin: PointerEvent | undefined;
  let width = 0;
  view.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || confirmed || names.length < 2) return;
    origin = e;
    width = view.clientWidth;
    view.setPointerCapture(e.pointerId);
  };
  view.onpointermove = e => {
    if (origin?.pointerId !== e.pointerId || motion.matches) return;
    const dx = e.clientX - origin.clientX;
    if (!row.classList.contains("dragging") && Math.abs(dx) < Math.max(5, Math.abs(e.clientY - origin.clientY))) return;
    row.classList.add("dragging");
    const shift = Math.max(-1, Math.min(1, dx / (width * stride)));
    seats.forEach((seat, offset) => position(seat, offset + shift));
  };
  view.onlostpointercapture = e => {
    if (origin?.pointerId !== e.pointerId) return;
    origin = undefined;
    turn(0);
  };
  view.onpointerup = e => {
    if (origin?.pointerId !== e.pointerId) return;
    const dx = e.clientX - origin.clientX;
    const dy = e.clientY - origin.clientY;
    const threshold = e.timeStamp - origin.timeStamp < 190 ? 16 : Math.min(32, width * .08);
    const tapped = (origin.target as Element).closest<HTMLElement>(".pickPortrait");
    origin = undefined;
    if (Math.abs(dx) >= Math.max(threshold, Math.abs(dy))) turn(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) turn(Number(tapped?.dataset.offset || 0));
    else turn(0);
  };
  function closeRoom() {
    if (dialog.classList.contains("closing")) return;
    if (motion.matches) return dialog.close();
    dialog.classList.add("closing");
    window.setTimeout(() => dialog.close(), 210);
  }
  dialog.querySelector<HTMLButtonElement>(".cancelPrediction")!.onclick = closeRoom;
  dialog.onclick = (e) => {
    if (e.target === dialog && !confirmed) closeRoom();
  };
  dialog.onclose = () => {
    letter?.destroy();
    dialog.remove();
  };
  const list = dialog.querySelector<HTMLElement>(".quickNames")!;
  const toggle = dialog.querySelector<HTMLButtonElement>(".quickSwitch")!;
  toggle.onclick = () => {
    if (confirmed) return;
    list.hidden = !list.hidden;
    toggle.setAttribute("aria-expanded",String(!list.hidden));
    toggle.textContent = list.hidden ? "Quick list" : ban ? "Round Table" : "Turret";
    dialog.classList.toggle("listing", !list.hidden);
    if (!list.hidden) {
      list.replaceChildren();
      for (const name of [...names, ""]) {
        const option = document.createElement("button");
        option.type = "button";
        option.textContent = name || "Clear";
        if (field.value === name && name) option.setAttribute("aria-current","true");
        option.onclick = () => commit(name, true);
        list.append(option);
      }
      list.querySelector<HTMLButtonElement>("button")?.focus();
    } else confirm.focus();
    dialog.scrollTop = 0;
  };
  confirm.onclick = () => commit(names[index], false);
  function commit(name: string, quick: boolean) {
    if (confirmed || !field.isConnected || field.disabled) return;
    confirmed = true;
    dialog.querySelector<HTMLButtonElement>(".cancelPrediction")!.disabled = true;
    dialog.classList.add("inscribed");
    confirm.textContent = ban ? "Written on slate" : "Letter sealed";
    field.value = name;
    field.dispatchEvent(new Event("input", {bubbles:true}));
    field.dispatchEvent(new Event("change", {bubbles:true}));
    if (quick) return closeRoom();
    if (ban) {
      writeSlate(written, name, motion.matches);
      window.setTimeout(closeRoom, motion.matches ? 850 : 1700);
    } else if (letter) {
      letter.confirm(name, motion.matches, closeRoom);
    } else {
      closeRoom();
    }
  }
  field.form.append(dialog);
  turn(0);
  dialog.showModal();
}
