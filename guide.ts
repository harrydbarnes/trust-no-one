import { chips, type Episode, formatRefreshEps } from "./engine";

const symbols = {
  quill: "M4 20l13-13M9 15l-4 1 1-5 8-8q8-2 7 2l-2 6-5 1 3 1-4 3z",
  coin: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6l4 6-4 6-4-6z",
  dagger: "M4 20l4-4m-4-4 8 8M7 15 17 3l4-1-1 5L9 17",
  split: "M12 21V12L5 5m0 6V5h6m1 7 7-7m-6 0h6v6",
  sweep: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M7 12l3 3 7-7",
  rival: "M2 7l10 3 10-3-1 8-5 3-4-3-4 3-5-3zM6 12l2 1m10-1-2 1",
  cup: "M5 3h14l-1 6q-1 5-6 5T6 9zM12 14v6m-5 1h10M6 8h12",
  shield: "M12 3l8 3.5v5.5c0 4.5-3.2 8-8 9.5-4.8-1.5-8-5-8-9.5V6.5z",
  games: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  crown: "M4 16 2 6l6 5 4-8 4 8 6-5-2 10zM5 20h14",
};
const icon = (k: keyof typeof symbols) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
const awards = {
  original: ["Each starting Traitor", "+5"],
  ban: ["Correct banishment", "+10"],
  kill: ["Correct murder", "+10"],
  rare: ["Rare pick (Lone Wolf)", "+5 extra"],
  offer: ["Correct recruitment pick", "+20"],
  shield: ["Correct Shield winner", "+5"],
  twist: ["Each correct twist", "+3"],
  set: ["All starting Traitors, no extras", "+10 extra"],
  count: ["Correct starting count", "+5"],
  removed: ["Traitors removed by the Final", "+5"],
  close: ["One away from the total", "+2"],
};
const points = (...keys: (keyof typeof awards)[]) =>
  `<dl class="pointList">${keys.map((k) => `<div><dt>${awards[k][0]}</dt><dd>${awards[k][1]}</dd></div>`).join("")}</dl>`;
const chipCards = [
  {
    name: chips[0],
    symbol: "dagger" as const,
    action: "Double your murder or banishment pick.",
    example: "10 → 20 pts",
    short: "With Lone Wolf you earn 30. A miss costs 5.",
    detail: "Dagger doubles the Lone Wolf bonus too, so 15 becomes 30. A miss costs 5.",
    refund: "Returned if your chosen departure is void.",
  },
  {
    name: chips[1],
    symbol: "split" as const,
    action: "Pick two names for murder or banishment.",
    example: "Either right · 7 instead of 10",
    short: "Score once. Lone Wolf adds 5.",
    detail:
      "Score once even if both names are right. Lone Wolf adds 5. Both names count when working out how popular each pick was.",
    refund: "Returned if your chosen departure is void.",
  },
  {
    name: chips[2],
    symbol: "sweep" as const,
    action: "Call both the murder and banishment.",
    example: "20 → 40 pts",
    short: "Hit both for +20 extra (plus rare bonuses). Misses score normally.",
    detail:
      "Hit both for +20 extra (plus any rare bonuses). Getting one or zero right scores normally.",
    refund: "Returned if either departure is void.",
  },
  {
    name: chips[3],
    symbol: "rival" as const,
    action: "Choose one rival in your league.",
    example: "You +5 · Rival −5",
    short: "Get the banishment right while your rival plays and gets it wrong. If they skip, you get the chip back.",
    detail:
      "If you predict the banishment correctly and your rival submits a wrong prediction, you gain 5 points and they lose 5. Each successful attacker earns 5, but your rival can lose at most 10 to Betrayals per episode. Safe Passage blocks the attack.",
    refund: "Returned if there’s no banishment or your rival skips the episode.",
  },
  {
    name: chips[4],
    symbol: "cup" as const,
    action: "Halve one rival’s episode score.",
    example: "Rival’s 20 → 10 pts",
    short: "Get murder or banishment right. Even a rival who gets both right can lose up to 15 points.",
    detail:
      "Once per series. Secretly target one rival and hit either departure to halve their positive episode points (max 15 lost, rounded in their favour). Your rival can lose points even if both their predictions are right. Safe Passage blocks the attack. Series points and negative scores are safe. Multiple Chalices only halve the score once. Rivals can poison each other.",
    refund: "Returned if your target skips the episode or both departures are void.",
  },
  {
    name: "Safe Passage",
    symbol: "shield" as const,
    action: "Block effects of Betrayal and Chalice for one episode.",
    example: "Protected",
    short: "Play alongside any chip. Once per series.",
    detail:
      "Once per series. Play secretly alongside any chip to block both Betrayal and Poisoned Chalice. Spent even if nobody attacks you. Blocked attackers still lose their chip.",
    refund: "Returned if both departures are void.",
  },
] as const;
const gameIcon = (path: string) =>
  `<svg class="gameArt" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const gamePreviews = [
  [
    "Traitor Tile",
    "The library",
    "8 tries · up to 10 game pts",
    "Guess a five-letter castle word. Exactly one tile lies on each wrong guess. The winning row tells the truth. Solve in one or two tries for 10 points. Each extra try costs one point, down to 4 on try eight. Unsolved scores 0.",
    "M5 8h38v30H5z M5 9l19 16L43 9 M5 38l14-17 M43 38L29 21 M20 25a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
  ],
  [
    "Breakfast Tables",
    "The great hall",
    "4 groups · up to 10 game pts",
    "Select four related words in the grid and seat them together. Each word belongs to one table. Four mistakes end the game.",
    "M11 24a13 13 0 1 0 26 0a13 13 0 1 0-26 0 M18 5h12 M18 43h12 M5 18v12 M43 18v12 M24 16v16 M16 24h16",
  ],
  [
    "Spot the Traitor",
    "The council",
    "2 attempts · up to 10 game pts",
    "Read five statements and find who’s lying. Faithful always tell the truth; Traitors always lie.",
    "M4 42Q8 6 24 4Q40 6 44 42L30 38L24 44L18 38Z M13 25Q24 9 35 25Q31 39 24 39Q17 39 13 25Z M18 26l3 1 M30 26l-3 1",
  ],
  [
    "The Armoury",
    "The armoury",
    "Up to 10 game pts",
    "Open chests to find the Shield. Numbers count horizontal and vertical steps. One cursed chest lies. Find the Shield in one or two opens for 10 points, or earn at least 3 by finishing.",
    "M24 4L42 10Q42 35 24 44Q6 35 6 10Z M24 11L28 17L24 32L20 17Z M16 29h16 M24 29v8",
  ],
] as const;
function chipExample(i: number, preview = false) {
  const c = chipCards[i];
  if (preview) {
    return `<div class="exampleBody" aria-hidden="${i !== 0}"><strong>${icon(c.symbol)}${c.name}</strong><p>${c.action}</p><b>${c.example}</b><p>${c.short}</p></div>`;
  }
  return `<div class="exampleBody"><strong>${icon(c.symbol)}${c.name}</strong><p>${c.action}</p><b>${c.example}</b><p>${c.detail}</p><p><strong>Refund:</strong> ${c.refund}</p></div>`;
}
function gameExample(i: number) {
  const [name, room, score, desc, path] = gamePreviews[i];
  return `<div class="exampleBody" aria-hidden="${i !== 0}"><div class="exampleHead"><strong>${gameIcon(path)}${name}</strong><span class="roomTag">${room}</span></div><b>${score}</b><p>${desc}</p></div>`;
}
const refresh = (eps: number[]) => {
  const label = formatRefreshEps(eps);
  return label
    ? `Standard chips refresh in ${label}, and the series admin may occasionally add another refresh.`
    : "Standard chips don’t refresh automatically, though the series admin may add a refresh.";
};
export function guideDeck(
  ep: Episode | undefined,
  deadline: string,
  eps: number[],
  invite: boolean,
  guest = invite,
) {
  const first = ep?.id === "1";
  const picks = ep?.noBan
    ? ep.closed
      ? "who gets a recruitment offer"
      : "who gets murdered"
    : ep?.closed
      ? "who gets banished"
      : "who gets banished and murdered";
  const firstSlideBody = !ep
    ? `<h3>Where to start</h3><p>Catch up on any episodes you’ve missed. Check Picks for the next confirmed deadline.</p><h3>Joining late?</h3><p>Watch and unseal earlier episodes before making your first picks.</p>`
    : first
      ? `<h3>Series Predictions (before Episode 1)</h3><p>Predict the <strong>starting Traitors</strong> and the twists you think will happen this series.</p><h3>No cast yet?</h3><p>Roll the dice for <strong>seat numbers</strong> now. They’ll turn into names once the cast arrives, or you can wait for the cast (usually New Year’s Day) to pick names yourself.</p><h3>Later episodes</h3><p>Predict who gets banished or murdered each episode.</p>`
      : ep.final
        ? `<h3>This round</h3><p>Back the winning side and pick up to two prize winners. You can sit out the wager.</p><h3>Joining late?</h3><p>Watch and unseal earlier episodes before making your first picks.</p>`
        : `<h3>This round</h3><p>Predict ${picks}.</p><h3>Joining late?</h3><p>Watch and unseal earlier episodes before making your first picks.</p>`;
  return `<div class="storyDeck" data-story="${invite ? "invite" : "guide"}">
 <div class="storyTrack" role="region" aria-label="How to play" aria-roledescription="carousel">
 <article class="storySlide storyIntro">
 <h2>${icon("quill")}${guest ? "Think you can read the castle?" : first ? "Make your predictions" : ep?.final ? "Play the Final" : ep ? "Make your picks" : "Catch up first"}</h2>
 ${ep ? `<div class="lockNote guestLock">${ep.final ? "Final" : "Episode " + Number(ep.id)} · Locks ${deadline}</div>` : guest ? '<div class="lockNote guestLock">Check Picks after joining for the latest deadline.</div>' : ""}
 <p>Predict who will be banished or murdered and compete with friends to uncover the sharpest detective in your league.</p>
 <p>Watch whenever you like. Save your picks before the deadline, then break the seal after watching to see how you did.</p>
 <p>Between episodes, the castle doors creak open for four optional daily trials. A separate trophy awaits the Games Champion.</p>
 ${guest ? '<h3>Your first move</h3><p>Choose a name and PIN to join. Open Picks to make your predictions. Chips and recruitment predictions are optional.</p>' : firstSlideBody}
 <p class="guideHint">Tap <strong>Save picks</strong> to enter. You can edit until the deadline. Drafts don’t count.</p>
 </article>
 <article class="storySlide">
 <h2>${icon("coin")}Earn points</h2>
 ${points("original", "ban", "kill", "rare", "offer", "shield", "twist")}
 <p><strong>Lone Wolf</strong> gives you 5 extra points for a correct banishment or murder pick if fewer than a quarter of those who submitted picked that person for the same outcome. You also qualify if you alone picked them and at least three players submitted.</p>
 <p><strong>Wrong guesses score 0</strong>, except optional riskier plays (Dagger, recruitment, and Final picks).</p>
 <p class="guideHint"><strong>Watch at your own pace.</strong> Break the seal after watching to see results and unlock your next picks.</p>
 </article>
 <article class="storySlide">
 <h2>Play a chip</h2>
 <p>Play one in any regular episode with departures (not the Final), or save it. Tap a chip to preview.</p>
 <div class="chipPreview" role="group" aria-label="Preview chips">${chipCards.map((c, i) => `<button type="button" aria-pressed="${i === 0}">${icon(c.symbol)}<span>${c.name}</span></button>`).join("")}</div>
 <div class="chipDesc" aria-live="polite" aria-atomic="true">${chipCards.map((_, i) => chipExample(i, true)).join("")}</div>
 <p class="refreshNote">${refresh(eps)} Poisoned Chalice and Safe Passage are once per series. No chips or Safe Passage in the Final.</p>
 </article>
 <article class="storySlide storyGames">
 <h2>${icon("games")}Daily Castle Trials</h2>
 <p>Four quick, spoiler-free mini-games each day for a separate trophy (no league points). Tap one to see how it works.</p>
 <div class="gamePreview" role="group" aria-label="Preview daily Castle Trials">${gamePreviews.map(([name, , , , path], i) => `<button type="button" aria-pressed="${i === 0}">${gameIcon(path)}<span>${name}</span></button>`).join("")}</div>
 <div class="gameDesc" aria-live="polite" aria-atomic="true">${gamePreviews.map((_, i) => gameExample(i)).join("")}</div>
 <p class="guideHint"><strong>Games Champion:</strong> separate from your prediction league. Each trial awards up to 10 game points, resetting at midnight UK, with your best five days each week counting.</p>
 </article>
 <article class="storySlide storyFinal">
 <h2>${icon("crown")}Win the Round Table</h2>
 <h3>League Champion</h3><p>Finish with the most prediction points across the series to win your league.</p>
 <h3>The Final</h3><p>Wager up to <strong>15 points</strong> on the winning side, and optionally pick up to two prize winners (<strong>+10</strong> right, <strong>−5</strong> wrong).</p>
 <p class="guideHint">Want more bragging rights between episodes? Chase the separate <strong>Games Champion</strong> trophy in the daily Castle Trials.</p>
 </article></div>
 <div class="storyNav"><button type="button" class="quiet storyPrev" disabled>Back</button>
 <div class="storyDots" role="group" aria-label="Slide progress">${["Picks", "Points", "Chips", "Games", "Trophies"].map((name, i) => `<button type="button" class="storyDot" aria-label="${name}, slide ${i + 1} of 5"></button>`).join("")}</div>
 <button type="button" class="storyNext">Next</button></div></div>`;
}
export function fullRules(eps: number[], deadline: string) {
  const section = (title: string, body: string) =>
    `<details><summary>${title}</summary><div>${body}</div></details>`;
  return [
    section(
      "Series predictions",
      points("original", "set", "count", "removed", "close", "twist") +
        `<p>Before Episode 1, choose one to five starting Traitors. Starting Traitors are the Traitors Claudia chooses at the Round Table (unless the show changes the mechanic). Recruits don’t count as starting Traitors, though if anything unexpected happens (such as a recruitment by the end of Episode 1), admin discretion applies. Include recruits in your estimate of how many Traitors leave.</p>
 <p>If the cast is unknown, roll for seat numbers now or come back once it’s announced (usually New Year’s Day) before lock. Without names or a roll, you miss the name points.</p>
 <p>Early removal is one prediction. Choose no removal, a removal with a return, or a removal without a return. A return settles it immediately. Otherwise it settles at the Final. Wrong twists score zero.</p>`,
    ),
    section(
      "Episode predictions",
      points("ban", "kill", "offer", "shield") +
        `<p>Each departure category pays once, even if two people leave. A miss scores zero unless you play Dagger. If nobody leaves in that category, the pick is void.</p><p>Recruitment is optional. Predict who receives an offer or ultimatum, whether they accept or decline. A different recipient costs 5 points. No offer scores zero.</p><p>From Episode 2 onwards (excluding the Final), you can also optionally pick a Shield winner for a flat 5 points. A miss or no Shield won scores zero.</p>`,
    ),
    section(
      "Rare picks",
      points("rare") +
        `<p>Earn the Lone Wolf bonus if fewer than a quarter of submitted players picked that name for the same departure (murder or banishment), or you were the only one in a round of at least three.</p><p>In a league of eight submissions, one correct player earns 15. Two correct players earn 10 each. Both Split Vote names count towards popularity.</p>`,
    ),
    section(
      "Chips and refunds",
      `<p>Play at most one chip per regular episode (not the Final or episodes without departures). Each standard chip is available once per round. ${refresh(eps)} Poisoned Chalice and Safe Passage are each once per series.</p>
 ${chipCards.map((_, i) => chipExample(i)).join("")}`,
    ),
    section(
      "The Final",
      `<p>Wagers replace chips. Back the Faithful or Traitors with up to 15 of your available points. Gain your stake if right, lose it if wrong. Stake zero to sit out.</p><p>Choose up to two prize winners separately. Each correct pick earns 10 and each miss costs 5.</p>`,
    ),
    section(
      "Daily games",
      `<p>Four spoiler-free Castle Trials (Traitor Tile, Breakfast Tables, Spot the Traitor and The Armoury) reset at midnight UK time. Each pays up to 10 game points, with one submission per trial each day.</p><p>Your league’s This series board shows your Games Champion score from 1 January. It adds your best five daily totals each Monday to Sunday, or all available days in a shorter week. Practice days and streaks don’t add points. Games never change the prediction league. Tied winners share awards. Daily awards close at midnight UK time and weekly awards after Sunday, or when the trials close. Each weekly game award counts your best five scores in that game. Times are personal and never break ties.</p><p>We record visits, game actions such as opening help, attempt counts and active playing time for league statistics. Your guesses stay on this device. The timer pauses when you leave the game, hide the page or open help.</p><p>Share results includes the public game link and no invite code. Each green square is worth 2 points, yellow 1 and black 0. Five white squares mean unplayed.</p>`,
    ),
    section(
      "Joining late",
      `<p>Catch up first. Joining on Episode 2 lets your first estimate of Traitors removed earn half points at the Final (2 for an exact match, 1 if one away). From Episode 3 onwards there is no removed-Traitors bonus. Future episode picks score normally.</p><p>If a league enables the catch-up honour system, players who miss a live lock can submit blind picks up to 1 hour before the next episode (closed in Final week), with no chips or Safe Passage. Main standings stay strict unless the league host approves an episode, with a toggle to include unapproved catch-up picks.</p>`,
    ),
    section(
      "Deadlines and spoilers",
      `${deadline ? `<p>Next deadline · <strong>${deadline}</strong></p>` : ""}<p>Tap Save picks before the UK deadline. When editing, tap Update picks. Your last submitted version counts until an update is saved.</p><p>Standings and other players’ picks stay hidden until you break the seal after watching. Unseal episodes in order. If results are pending, you can still play the next open round.</p>`,
    ),
    "<p>To keep the competition fair, we may update these rules during the series to correct scoring errors or address situations we couldn’t foresee before launch.</p>",
    "<p>Also, some more fun stuff might be added. Apologies for that!</p>",
  ].join("");
}
