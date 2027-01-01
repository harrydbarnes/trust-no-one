export const trialNames = {
  TraitorTile: "Traitor Tile",
  Breakfast: "Breakfast Tables",
  Spot: "Spot the Traitor",
  ChestHunt: "The Armoury",
};
export type Trial = keyof typeof trialNames;

// These illustrations are independent of the daily puzzles and player state.
function letters(step: number) {
  const row = (word: string, won = false) =>
    '<div class="demoRow">' +
    [...word]
      .map((letter, i) => {
        const mark =
          won || (step && !i) ? "exact" : step >= 2 && i === 2 ? "near" : "";
        const animate = won || step < 2 || (step === 2 && i === 2);
        return `<span class="letter ${mark} ${animate ? "demoPop" : ""}" style="animation-delay:${i * 85}ms">${letter}</span>`;
      })
      .join("") +
    "</div>";
  return (
    row("CRANE") +
    (step === 3 ? row("CLOAK", true) : "") +
    "<small>" +
    [
      "First guess",
      "One false clue",
      "The A should have a gold ring",
      "Solved in two tries",
    ][step] +
    "</small>"
  );
}

const cards = [
  "PAWN",
  "RAIN",
  "HARP",
  "RED",
  "FLUTE",
  "KING",
  "BLUE",
  "SNOW",
  "GREEN",
  "WIND",
  "ROOK",
  "DRUM",
  "HAIL",
  "BELL",
  "GOLD",
  "BISHOP",
];
function breakfast(step: number) {
  const seated = step >= 2;
  return (
    (seated
      ? '<div class="demoGroup demoPop">Chess pieces<br>PAWN · KING · ROOK · BISHOP</div>'
      : "") +
    '<div class="demoCards">' +
    cards
      .map((word, i) => {
        const match = i % 5 === 0;
        if (match && seated) return "";
        const selected =
          (match && step === 1) || (step === 3 && [1, 7, 9, 12].includes(i));
        return `<span class="${selected ? "demoPop picked" : ""}" style="animation-delay:${i * 65}ms">${word}</span>`;
      })
      .join("") +
    "</div>" +
    (step === 1 ? "<small>Seat these four · 4/4</small>" : "")
  );
}

function council(step: number) {
  return (
    '<div class="demoCouncil">' +
    [
      ["Ada", "Kit is a Traitor."],
      ["Kit", "Ada is a Traitor."],
      ["Mae", "Ada is Faithful."],
      ["Leo", "Mae is Faithful."],
      ["Ivy", "Leo is Faithful."],
    ]
      .map(([name, line], i) => {
        const highlight =
          (step === 1 && i < 2) || (step === 2 && (i === 0 || i === 2));
        const liar = step === 3 && i === 1;
        return `<div class="${highlight ? "picked demoPop" : liar ? "demoLie demoPop" : ""}"><b>${name}</b><span>${line}</span>${liar ? "<b>Traitor</b>" : ""}</div>`;
      })
      .join("") +
    "</div>"
  );
}

function armoury(step: number) {
  return (
    '<div class="chestGrid">' +
    Array.from({ length: 25 }, (_, i) => {
      const curse = i === 20 && step >= 2;
      const win = i === 7 && step === 3;
      const clue = i === 0 || (step >= 1 && i === 4);
      const fresh = i === [0, 4, 20, 7][step];
      const style = win
        ? "shieldFound"
        : curse
          ? "cursed"
          : clue
            ? "revealed"
            : "";
      return `<span class="coffer ${style} ${fresh ? "demoPop" : ""}">${
        win
          ? '<svg width="24" height="26" viewBox="0 0 32 34"><path fill="currentColor" d="M16 1L30 6Q30 25 16 33Q2 25 2 6Z"/></svg>'
          : curse
            ? "8"
            : clue
              ? "3"
              : "<i></i>"
      }</span>`;
    }).join("") +
    "</div>"
  );
}

export const tutorials = {
  TraitorTile: {
    draw: letters,
    steps: [
      "Guess a five-letter castle word in eight tries. Type CRANE and press Enter.",
      "Green puts C first. Lines say R, A, N and E are absent. One colour is false. Even green can lie.",
      "CLOUD would make all five clues true. Impossible! Try CLOAK. Its A belongs elsewhere, so the A was the lie.",
      "All green! A winning guess always tells the truth. Check for exactly one false clue in each earlier row.",
    ],
    tips: "Green means right place, a gold ring means elsewhere and a line means absent or no copies left. The false clue can be in any position on each guess. Keys show letters tried.",
    score:
      "Solve in one or two tries for 10 points. Each extra try costs one point, down to 4 on try eight. Unsolved scores 0.",
  },
  Breakfast: {
    draw: breakfast,
    steps: [
      "Seat all 16 words at four tables. Each table needs four words with a shared theme. Can you spot the chess pieces?",
      "Tap PAWN, KING, ROOK and BISHOP. Check the four gold cards, then tap Seat these four.",
      "A match! The chess pieces take their seats. Now look for a link among the remaining words.",
      "RAIN, SNOW, WIND and HAIL are all types of weather. Keep going until every table is full.",
    ],
    tips: "Tap a selected card to put it back. Each word belongs to one table. Four mistakes end the game.",
    score:
      "Earn 2 points per table. Finish all four for 2 extra with no mistakes or 1 extra with one. Keep the points you’ve earned.",
  },
  Spot: {
    draw: council,
    steps: [
      "Here there’s one Traitor. Traitors always lie. The Faithful always tell the truth.",
      "Ada and Kit accuse each other. They can’t both be telling the truth.",
      "Mae says Ada is Faithful. If Ada were a Traitor, Mae would be lying too. There’s only one liar.",
      "Ada must be Faithful, so her accusation is true. Mark Kit as your suspect and tap Accuse.",
    ],
    tips: "Check how many Traitors you need to find. Tap a name to cycle through suspect, Faithful and unmarked. Accuse all suspects together. Marking Faithful is optional. “If A, then B” is false only when A is true and B is false.",
    score: "Score 10 first time, 5 second time or zero after two misses.",
  },
  ChestHunt: {
    draw: armoury,
    steps: [
      "Find the Shield. The top left chest says 3 steps away. Count up, down, left or right. No diagonals.",
      "Top right also says 3. If both are true, go two across and one down from either corner.",
      "One chest always lies. Bottom left says 8. That would put the Shield in the top right chest, already empty!",
      "So both 3s are true. Open the middle chest in the second row to claim the Shield.",
    ],
    tips: "Only one empty chest is cursed. Its number is always wrong. Compare several clues. Use the arrow keys to move and Enter to open.",
    score:
      "Find the Shield in 1 or 2 opens for 10 points. Opens 3 to 8 earn 9, 8, 7, 6, 5 or 4. From 9 onwards you earn 3. The winning chest counts.",
  },
};
export function showTutorial(
  game: Trial,
  action = "Back to trials",
  finish?: () => void,
) {
  const { steps, draw, tips, score } = tutorials[game];
  const modal = document.createElement("dialog");
  modal.className = "trialLesson";
  modal.setAttribute("aria-labelledby", "trialLessonTitle");
  if ("closedBy" in HTMLDialogElement.prototype)
    (modal as HTMLDialogElement & { closedBy?: string }).closedBy = "any";
  modal.innerHTML = `
    <header><div><h2 id="trialLessonTitle">How to play</h2><div class="lessonSub">${trialNames[game]} · Walkthrough</div></div>
      <button class="quiet" aria-label="Close tutorial" data-close>×</button></header>
    <div class="demoScroll">
      <div role="status" aria-atomic="true"><strong></strong><p></p></div>
      <div class="demoProgress" aria-hidden="true">${steps.map(() => "<span><i></i></span>").join("")}</div>
      <div class="demoFrame">
        <div class="demoStage" aria-hidden="true"></div>
        <div class="demoWatchNote">Walkthrough (watch only)</div>
      </div>
      <div class="demoTools">
        <button class="quiet" data-replay>Replay walkthrough</button>
        <button class="quiet" data-pause>Pause</button>
        <button data-next>Next step</button>
      </div>
      <div class="lessonTabs" role="group" aria-label="Rules and scoring">
        <button type="button" class="quiet lessonTab" data-info="rules" aria-expanded="false"><span>▸</span> Rules</button>
        <button type="button" class="quiet lessonTab" data-info="scoring" aria-expanded="false"><span>▸</span> Scoring</button>
      </div>
      <div class="lessonPanel" hidden><p></p></div>
    </div>
    <button class="primary" data-close>${action}</button>`;
  const get = (selector: string) => modal.querySelector<HTMLElement>(selector)!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let step = 0;
  let playing = !reduce.matches;
  const bars = modal.querySelectorAll<HTMLElement>(".demoProgress i");
  const duration = 4600;
  let elapsed = 0;
  let frame = 0;
  const last = () => step === steps.length - 1;
  function schedule() {
    cancelAnimationFrame(frame);
    const manual = reduce.matches;
    const autoplay = !manual && playing && !last();
    get("[data-replay]").hidden = !last();
    get("[data-pause]").hidden = last() || manual;
    get("[data-pause]").textContent = playing ? "Pause" : "Continue";
    get("[data-next]").hidden = last();
    get(".demoStage").classList.toggle("canPause", !manual && !last());
    get(".demoStage").classList.toggle(
      "paused",
      !playing && !last() && !manual,
    );
    if (!autoplay || document.hidden) return;
    let previous = performance.now();
    function advance(now: number) {
      elapsed += Math.max(0, now - previous);
      previous = now;
      bars[step].style.transform = `scaleX(${elapsed / duration})`;
      if (elapsed >= duration) {
        step++;
        paint();
      } else frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  }
  function paint() {
    elapsed = 0;
    const focused = modal.querySelector(".demoTools :focus");
    bars.forEach((bar, i) => {
      const filled = i < step || (i === step && (last() || reduce.matches));
      bar.style.transform = filled ? "scaleX(1)" : "scaleX(0)";
    });
    get("strong").textContent = `Walkthrough · ${step + 1} of ${steps.length}`;
    get("p").textContent = steps[step];
    get(".demoStage").innerHTML = draw(step);
    get(".primary").textContent =
      action === "Start trial" && !last() ? "Skip walkthrough and play" : action;
    schedule();
    if (focused && (focused as HTMLElement).hidden)
      get(last() ? "[data-replay]" : "[data-next]").focus({
        preventScroll: true,
      });
  }
  function pause() {
    playing = false;
    schedule();
  }
  function toggle() {
    if (reduce.matches || last()) return;
    playing = !playing;
    schedule();
  }
  get("[data-pause]").onclick = toggle;
  get(".demoStage").onclick = toggle;
  get("[data-next]").onclick = () => {
    step++;
    paint();
  };
  get("[data-replay]").onclick = () => {
    step = 0;
    playing = !reduce.matches;
    paint();
  };
  let openInfo: "rules" | "scoring" | null = null;
  const infoPanel = get(".lessonPanel");
  const infoText = infoPanel.querySelector("p")!;
  modal.querySelectorAll<HTMLButtonElement>(".lessonTab").forEach((tab) => {
    tab.onclick = () => {
      const which = tab.dataset.info as "rules" | "scoring";
      const closing = openInfo === which;
      openInfo = closing ? null : which;
      modal.querySelectorAll<HTMLButtonElement>(".lessonTab").forEach((b) => {
        const active = b.dataset.info === openInfo;
        b.setAttribute("aria-expanded", String(active));
        b.classList.toggle("active", active);
        const arrow = b.querySelector("span");
        if (arrow) arrow.textContent = active ? "▾" : "▸";
      });
      if (!openInfo) {
        infoPanel.hidden = true;
        return;
      }
      pause();
      infoText.textContent = openInfo === "rules" ? tips : score;
      infoPanel.hidden = false;
      if (!reduce.matches && infoPanel.animate) {
        infoPanel.animate(
          [
            { opacity: 0, transform: "translateY(-6px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 220, easing: "ease-out" },
        );
      }
      infoPanel.scrollIntoView({
        block: "nearest",
        behavior: reduce.matches ? "auto" : "smooth",
      });
    };
  });
  modal
    .querySelectorAll("button[data-close]")
    .forEach((b) => b.addEventListener("click", () => modal.close()));
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e: PointerEvent) => {
      const r = modal.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    modal.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e);
    });
    modal.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e)) modal.close();
    });
  }
  document.addEventListener("visibilitychange", schedule);
  reduce.addEventListener("change", pause);
  modal.onclose = () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", schedule);
    reduce.removeEventListener("change", pause);
    modal.remove();
    finish?.();
  };
  document.body.append(modal);
  paint();
  modal.showModal();
}
