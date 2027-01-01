import { OFFICIAL_CAST_NAMES } from "./cast.ts";
import type { Episode, PickRow, Result } from "./engine.ts";

const legacy = "Ada Bea Cal Dion Esme Finn Gus Hope Ivan Joy Kit Lou Max Nell Oscar Pip Quinn Ruby Sam Tess".split(" ");
const rename = (name: string) => OFFICIAL_CAST_NAMES[legacy.indexOf(name)] ?? name;

function cleanPicks(fields: Partial<PickRow>, e: Episode) {
  if (e.closed) fields.kill = "";
  if (e.noBan) fields.ban = "";
  if (e.closed && e.noBan) {
    Object.assign(fields, { chip: "", extra: "", target: "ban", rival: "", shield: "" });
    delete fields.personalShield;
  }
}

export function updateDraftFields(fields: Record<string, string>, e: Episode, cast: string[]) {
  if (cast.join() === OFFICIAL_CAST_NAMES.join()) {
    for (const key of Object.keys(fields))
      if (/^(o\d+|last\d+|ban|kill|offer|extra|shield)$/.test(key))
        fields[key] = rename(fields[key]);
  }
  cleanPicks(fields, e);
}

export function upgradeRehearsal(s: {
  cast: string[];
  castSeats: string[];
  eps: Episode[];
  ps: Record<string, Record<string, PickRow>>;
  rs: Record<string, Result>;
}, seed: Episode[]) {
  // Only replace the old built-in roster. Leave custom rehearsals alone.
  if (s.cast.join() !== legacy.join()) return;
  s.cast = [...OFFICIAL_CAST_NAMES];
  s.castSeats = [];
  for (const e of s.eps) {
    const defaults = seed.find(d => d.id === e.id && d.date === e.date);
    if (defaults && !s.rs[e.id]) Object.assign(e, defaults);
    for (const p of Object.values(s.ps[e.id] || {})) {
      for (const k of ["ban", "kill", "offer", "extra", "shield"] as const)
        if (p[k]) p[k] = rename(p[k]);
      p.original = (p.original || []).map(rename);
      p.last = (p.last || []).map(rename);
      cleanPicks(p, e);
    }
    const r = s.rs[e.id];
    if (r) for (const k of ["ban", "kill", "offer", "original", "last", "departed", "returned", "shield"] as const)
      if (r[k]) r[k] = r[k].map(rename);
  }
}
