// Display only. The form, stored pick and scorer always use the cast name.
export const chalkNames = new Map(Object.entries({
  Amiel:"AMEEL", Amiyna:"AMINA", Andrew:"ANDROO", Caroline:"CAROLYN",
  Chloe:"CLOE", Clare:"CLAIR", Courtney:"CORTNY", Curtis:"KERTIS",
  Foyzer:"FOYZAR", Henry:"HENREY", Jack:"JAK", JJ:"JAY-J", Josh:"JORSH",
  Kamala:"KAMLA", Maddy:"MADIE", Neil:"NEEL", Pippa:"PIPA", Rebecca:"REBEKA",
  Sharon:"SHAREN", Shay:"SHAE", Sue:"SOO", Taylor:"TAYLA", Trisha:"TRISCHA"
}));

// Single-line pen paths in writing order. A second, faint stroke leaves chalk dust.
const letters: Record<string,string> = {
  A:"M0 16L5 0 11 16M2 10L9 10", B:"M1 0L1 16M1 0C13 -1 12 7 1 7Q12 7 10 13Q9 16 1 16",
  C:"M10 2C-2 -6 -4 22 10 15", D:"M1 0L1 16M1 0C14 0 13 16 1 16",
  E:"M10 0L1 0 0 16 10 16M1 8L8 8", F:"M10 0L1 0 0 16M1 8L8 8",
  H:"M1 0L0 16M10 0L10 16M0 8L10 7", I:"M2 0L8 0M5 0L5 16M2 16L8 16",
  J:"M3 0L11 0M9 0L9 12Q7 20 0 13", K:"M1 0L0 16M10 0L1 9 10 16",
  L:"M1 0L0 16 10 16", M:"M0 16L1 0 6 10 11 0 11 16",
  N:"M0 16L1 0 10 16 11 0", O:"M6 0C-2 -1 -2 17 5 16C12 17 13 0 5 0",
  P:"M1 16L1 0C14 -2 12 10 1 9", R:"M1 16L1 0C14 -2 12 9 1 8L11 16",
  S:"M10 2C3 -4 -5 5 5 8S10 20 0 14", T:"M0 0L11 0M6 0L5 16",
  Y:"M0 0L5 8 11 0M5 8L5 16", Z:"M0 0L10 0 0 16 11 16", "-":"M1 8L9 8"
};

export function writeSlate(board: HTMLElement, name: string, still: boolean) {
  const text = chalkNames.get(name) || name.toUpperCase();
  if (![...text].every(c => letters[c])) {
    board.textContent = text;
    return;
  }
  const width = Math.max(68, text.length * 15);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox", `0 0 ${width} 24`);
  [...text].forEach((c,i) => {
    const path = document.createElementNS(ns,"path");
    const x = (width - text.length * 15)/2 + i*15 + 2;
    path.setAttribute("transform",`translate(${x} ${[4,3,5,4][i%4]}) rotate(${[-4,2,-2,3][i%4]} 5 8)`);
    path.setAttribute("d",letters[c]);
    path.setAttribute("pathLength","1");
    if (!still) path.style.animation = `chalkStroke ${950/text.length}ms linear ${i*950/text.length}ms both`;
    svg.append(path,path.cloneNode());
  });
  board.append(svg);
}
