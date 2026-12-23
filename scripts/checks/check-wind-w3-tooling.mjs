#!/usr/bin/env node
/** W3: manual compare tooling present (production score unchanged until review). */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const script = path.join(root, "scripts", "wind-w3-score-compare.mjs");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

if (!fs.existsSync(script)) {
  console.error("check-wind-w3-tooling: missing wind-w3-score-compare.mjs");
  process.exit(1);
}
if (!pkg.scripts || !pkg.scripts["compare:wind-w3"]) {
  console.error("check-wind-w3-tooling: missing npm run compare:wind-w3");
  process.exit(1);
}
console.log("check-wind-w3-tooling: OK (use npm run compare:wind-w3 before score rollout)");