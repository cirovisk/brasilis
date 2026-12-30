#!/usr/bin/env node
/**
 * Compiles all 5 Brasilis JSON packs in data/*.json into Foundry VTT LevelDB
 * compendiums in packs/<pack>/ using classic-level.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ClassicLevel } from "classic-level";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "data");
const PACKS_DIR = path.join(ROOT_DIR, "packs");

const PACK_NAMES = [
  "ancestries-and-heritages",
  "class-options",
  "feats",
  "spells",
  "deities"
];

async function compilePack(packName) {
  const jsonPath = path.join(DATA_DIR, `${packName}.json`);
  const packDir = path.join(PACKS_DIR, packName);
  const payload = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const folders = payload.folders ?? [];
  const items = payload.items ?? [];

  fs.rmSync(packDir, { recursive: true, force: true });
  fs.mkdirSync(packDir, { recursive: true });

  const db = new ClassicLevel(packDir, {
    keyEncoding: "utf8",
    valueEncoding: "json"
  });

  await db.open();
  const batch = db.batch();

  for (const folder of folders) {
    batch.put(`!folders!${folder._id}`, folder);
  }
  for (const item of items) {
    batch.put(`!items!${item._id}`, item);
  }

  await batch.write();
  await db.close();
  console.log(`Built packs/${packName}: ${folders.length} folders, ${items.length} items`);
}

fs.mkdirSync(PACKS_DIR, { recursive: true });
for (const packName of PACK_NAMES) {
  await compilePack(packName);
}
