import { mkdirSync, copyFileSync } from "node:fs";

// Only ship playback assets. Review renders and working files stay local.
mkdirSync("dist/v2", { recursive: true });
for (const file of "invite.html invite.css film.css title.css bodoni-moda-LICENSE.txt invite.js film.js paint.js player.js art.js rooms.js props.js score.wav cliff.png roost.png cliff-share.jpg".split(" ")) {
  copyFileSync("v2/" + file, "dist/v2/" + file);
}
