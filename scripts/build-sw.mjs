import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const assets = readdirSync("dist/assets").map((name) => `/assets/${name}`);
const sw = readFileSync("public/sw.js", "utf8").replace(
  "['/','/icon.svg','/manifest.webmanifest']",
  JSON.stringify([
    "/",
    "/icon.svg",
    "/icon-192.png",
    "/icon-512.png",
    "/manifest.webmanifest",
    ...assets,
  ]),
);
const version = createHash("sha256")
  .update(assets.join("|"))
  .digest("hex")
  .slice(0, 12);
writeFileSync(
  "dist/sw.js",
  sw.replace("zubaan-shell-v1", `zubaan-shell-${version}`),
);
console.log(`Offline shell: ${assets.length} assets precached.`);
