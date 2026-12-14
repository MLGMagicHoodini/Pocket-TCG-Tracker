// Shared test helpers: loads the real data files from the {HASH} source folder.
import { readFileSync } from "node:fs";

export const SRC = new URL("../{HASH}/", import.meta.url);

export function readJSON(path) {
  return JSON.parse(readFileSync(new URL(path, SRC), "utf8"));
}

/** [{meta, data}] for every set listed in expansions.json */
export function loadAllSets() {
  return readJSON("expansions.json").map((meta) => ({
    meta,
    data: readJSON(meta.location.replace(/^\{HASH\}\//, "")),
  }));
}
