// Watched episodes and published results advance independently.
export type Visit = {
  seen: number;
  scored?: string[];
  total: number;
  rank: number;
  openEp: string;
};

export function newResults(previous: Visit, scored: string[]) {
  // Older visits recorded only the watched count. Don't replay the entire series.
  const known = previous.scored;
  return scored.filter(id => Array.isArray(known)
    ? !known.includes(id)
    : Number(id) > previous.seen);
}

export function sealPhase(published: boolean, elapsedMs: number, rehearsal = false) {
  if (published) return "ready";
  return !rehearsal && elapsedMs < 3600000 ? "airing" : "pending";
}
