import { execSync } from "node:child_process";

let buildSha = "dev";
try {
  buildSha = execSync("git rev-parse --short HEAD", {
    stdio: ["ignore", "pipe", "ignore"],
  })
    .toString()
    .trim();
} catch {
  buildSha = "dev";
}

export default {
  define: {
    __APP_BUILD__: JSON.stringify(buildSha || "dev"),
  },
};
