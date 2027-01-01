import { chips, type ScoreLine, type PickRow } from "./engine.ts";

type Art = "castle" | "owl" | "bar" | "library" | "letter" | "shield";
export type Beat = { art: Art; title: string; detail: string; value?: number; saved?: number };
type Table = Record<string, { lines: ScoreLine[] }>;
const name = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

// Only announce attacks the scorer actually resolved. A submitted chip may
// have missed, been returned, or shared a single loss with several attackers.
export function chipBeats(id: string, ep: string, table: Table, pick: PickRow | undefined, saved: number) {
  const own = table[id]?.lines.filter(l => l.round === ep) || [];
  const beats: Beat[] = [];
  const [dagger, split, sweep, betrayal, chalice] = chips;
  const add = (art: Art, title: string, detail: string, value?: number) =>
    beats.push({art, title, detail, value});
  for (const { label, value } of own) {
    if (label.endsWith(" returned")) {
      add("letter", label, "Yours to play another night.");
    } else if (label.startsWith("Lone Wolf · ")) {
      add("owl", "Lone Wolf", "Few others called that " + label.split(" · ")[1].toLowerCase() + ".", value);
    } else if (label.startsWith(dagger + " · ")) {
      add("library", dagger, "Your " + label.split(" · ")[1].toLowerCase() + " prediction paid double.", value);
    } else if (label.endsWith(" · Dagger missed")) {
      add("library", dagger, "Your " + label.split(" · ")[0].toLowerCase() + " prediction missed.", value);
    } else if (label.endsWith(" · Split Vote")) {
      add("letter", split, "One of your two names was right.", value);
    } else if (label === "Clean Sweep · bonus") {
      add("castle", sweep, "You called both departures.", value);
    } else if (label.startsWith("Betrayal · from ")) {
      add("letter", betrayal, "You outwitted " + name(label.split(" · from ")[1]) + ".", value);
    } else if (label.startsWith("Betrayal · to ")) {
      add("letter", betrayal, name(label.split(" · to ")[1]) + " took points from you.", value);
    } else if (label.startsWith("Poisoned Chalice · from ")) {
      const names = label.split(" · from ")[1].split(", ").map(name);
      add("bar", chalice, names.join(", ") + (names.length > 1 ? " targeted you. Only one dose counted." : " slipped poison into your glass."), value);
    } else if (label.includes(" · blocked by ")) {
      const [chip, target] = label.split(" · blocked by ");
      add(chip === betrayal ? "letter" : "bar", chip, name(target) + " stopped you.");
    }
  }
  // An incoming attack does not account for the player's own chip.
  if (pick?.chip && !own.some(({label}) =>
    label === pick.chip + " returned" || label.startsWith(pick.chip + " · blocked by ") ||
    (pick.chip === betrayal && label.startsWith("Betrayal · from ")) ||
    (pick.chip === sweep && label === "Clean Sweep · bonus") ||
    (pick.chip === split && label.endsWith(" · Split Vote")))) {
    const rival = name(pick.rival || "");
    if (pick.chip === chalice) {
      const loss = table[pick.rival]?.lines.find(l => l.round === ep &&
        l.label.startsWith("Poisoned Chalice · from ") && l.label.split(" · from ")[1].split(", ").includes(id));
      if (loss) add("bar", chalice, rival + " lost " + -loss.value + " points" +
        (loss.label.includes(", ") ? " to the combined attack." : " to your poison."));
      else add("bar", chalice, rival + " lost no points to your poison.");
    } else if (pick.chip === betrayal) add("letter", betrayal, "You took no points from " + rival + ".");
    else if (pick.chip === sweep) add("castle", sweep, "Both predictions had to land. No bonus tonight.");
    else if (pick.chip === split) add("letter", split, "Neither of your two names came up.");
  }
  if (own.some(l => l.label === "Safe Passage did its job!")) {
    for (const chip of [betrayal, chalice]) {
      const attackers = Object.keys(table).filter(player => table[player].lines.some(l =>
        l.round === ep && l.label === chip + " · blocked by " + id + "’s Safe Passage"));
      if (attackers.length) add(chip === chalice ? "bar" : "letter", chip,
        attackers.map(name).join(", ") + (chip === chalice ? " tried to poison you." : " tried to steal from you."));
    }
    beats.push({art:"shield",title:"Safe Passage",detail:"You were protected.",saved});
  }
  return beats;
}
