#!/usr/bin/env node
// Buduje osobne paczki do sklepów z jednego kodu:
//   dist/dr-lens-<wersja>-firefox.zip – background.scripts + browser_specific_settings
//   dist/dr-lens-<wersja>-chrome.zip  – background.service_worker, bez kluczy Firefoksa
// Manifest w repo zawiera oba warianty tła, żeby dało się wczytać katalog bez budowania.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const FILES = [
  "background.js",
  "content.js",
  "content.css",
  "options.html",
  "options.css",
  "options.js",
  "icons/icon-16.png",
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-96.png",
  "icons/icon-128.png",
];

const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const { version } = manifest;

const variants = {
  firefox(m) {
    m.background = { scripts: m.background.scripts };
    return m;
  },
  chrome(m) {
    m.background = { service_worker: m.background.service_worker };
    delete m.browser_specific_settings;
    return m;
  },
};

rmSync(dist, { recursive: true, force: true });
for (const [name, transform] of Object.entries(variants)) {
  const dir = join(dist, name);
  for (const f of FILES) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    cpSync(join(root, f), join(dir, f));
  }
  const m = transform(structuredClone(manifest));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(m, null, 2) + "\n");
  const zip = join(dist, `dr-lens-${version}-${name}.zip`);
  execFileSync("zip", ["-q", "-r", "-X", zip, "."], { cwd: dir });
  console.log(`✓ ${zip}`);
}
