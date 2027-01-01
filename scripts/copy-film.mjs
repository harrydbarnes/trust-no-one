import { mkdirSync, copyFileSync } from "node:fs";

// Only ship playback assets. Review renders and working files stay local.
mkdirSync("dist/v2", { recursive: true });
for (const file of "invite.html invite.css film.css title.css bodoni-moda-LICENSE.txt invite.js film.js paint.js player.js cliff.webp roost.webp cliff-share.jpg".split(" ")) {
  copyFileSync("v2/" + file, "dist/v2/" + file);
}

for (const quality of ["light", "fine"]) {
  mkdirSync("dist/v2/" + quality, { recursive: true });
  const files = Array.from({ length: 9 }, (_, i) => i + ".webp");
  for (const file of [...files, "score.mp3", "narration.mp3"]) {
    copyFileSync(`v2/${quality}/${file}`, `dist/v2/${quality}/${file}`);
  }
}
