/**
 * stamp-version.js — cache busting for GitHub Pages (which lets browsers keep files for ~10 minutes).
 * Hashes the shipped files, writes the hash into the ?v= of css/js links and into version.json.
 * Every page compares its own version with version.json on load and moves to the newest one if it is stale.
 * Runs as the last step of `npm run dist`.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const PAGES = ["home.html", "danh-sach-de-cu.html", "about.html", "detail.html", ...readdirSync(".").filter((f) => /^de-cu-.+\.html$/.test(f)).sort()]; // de-cu-*: scripts/build-de-cu.js
const MODULES = "assets/html-modules";
const files = ["css/main.css", "js/importHtml.js", "js/loader.js", "js/init-dist.js", "skin/about/kv-about.json", ...readdirSync(MODULES).sort().map((f) => `${MODULES}/${f}`)];
const read = (f) => readFileSync(f, "utf8");
const strip = (s) => s.replace(/\?v=[\w-]+/g, "").replace(/WCA_VERSION = "[^"]*"/, 'WCA_VERSION = ""');

const hash = createHash("sha256");
PAGES.forEach((f) => hash.update(strip(read(f))));
files.forEach((f) => hash.update(read(f)));
const v = hash.digest("hex").slice(0, 10);

PAGES.forEach((page) => writeFileSync(page, strip(read(page))
  .replace('WCA_VERSION = ""', `WCA_VERSION = "${v}"`)
  .replace(/(href|src)="(css\/main\.css|js\/[\w.-]+\.js)"/g, `$1="$2?v=${v}"`)));
writeFileSync("index.html", strip(read("index.html")).replace("url=home.html", `url=home.html?v=${v}`));
writeFileSync("version.json", JSON.stringify({ v }) + "\n");
console.log("version", v);
