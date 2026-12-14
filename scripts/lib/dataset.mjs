// Shared by sync-data.mjs and check-upstream.mjs: downloading the open dataset
// (https://github.com/flibustier/pokemon-tcg-pocket-database, MIT) and converting its cards to this app's format.
import { readFileSync } from "node:fs";

// GitHub main is usually newer than the npm package, so try it first; jsDelivr is the fallback.
const SOURCES = [
  "https://raw.githubusercontent.com/flibustier/pokemon-tcg-pocket-database/main/dist/",
  "https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database@latest/dist/",
];

/** Loads one dataset file, from a local directory (fromDir) or the network. */
export async function load(name, fromDir = null) {
  if (fromDir) return JSON.parse(readFileSync(`${fromDir}/${name}`, "utf8"));
  const errors = [];
  for (const base of SOURCES) {
    try {
      const res = await fetch(base + name, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      console.log(`loaded ${name} from ${base}`);
      return json;
    } catch (e) { errors.push(`${base + name}: ${e.message}`); }
  }
  throw new Error("Could not download " + name + "\n  " + errors.join("\n  "));
}

/** Rarity codes of the dataset -> the symbols used by this app (verified against the rarity counts of existing sets). */
export const CODES = { C: "\u2662", U: "\u2662\u2662", R: "\u2662\u2662\u2662", RR: "\u2662\u2662\u2662\u2662",
  AR: "\u2606", SR: "\u2606\u2606", SAR: "\u2606\u2606", IM: "\u2606\u2606\u2606", UR: "\u265b",
  S: "\u263c", SSR: "\u263c\u263c" };

/** Converts the dataset's rarity label to the symbols used by this app. Returns null if unknown. */
export function mapRarity(label) {
  const s = String(label ?? "").trim();
  if (CODES[s]) return CODES[s];
  if (/crown|♛/i.test(s)) return "♛";
  const count = (re) => (s.match(re) || []).length;
  const diamonds = count(/[◊♢◇]/g), stars = count(/[☆★]/g), shiny = count(/[✵☼]/g);
  if (diamonds && diamonds <= 4 && !stars && !shiny) return "♢".repeat(diamonds);
  if (stars && stars <= 3 && !diamonds && !shiny) return "☆".repeat(stars);
  if (shiny && shiny <= 2) return "☼".repeat(shiny);
  return null;
}

export const TYPES = { grass: "Grass", fire: "Fire", water: "Water", lightning: "Lightning", electric: "Lightning",
  psychic: "Psychic", fighting: "Fighting", darkness: "Darkness", dark: "Darkness", metal: "Metal",
  steel: "Metal", dragon: "Dragon", colorless: "Colorless", fairy: "Fairy", item: "Item",
  supporter: "Supporter", tool: "Pokémon Tool", "pokémon tool": "Pokémon Tool", "pokemon tool": "Pokémon Tool",
  normal: "Colorless", stadium: "Stadium" };
export const mapType = (c) => TYPES[String(c.element ?? c.type ?? "").toLowerCase()] ?? "Colorless";

// Dataset set codes that differ from the ids used in this app
export const SET_ALIASES = { "PROMO-A": "P-A", "PROMO-B": "P-B", "PROMO-C": "P-C" };
// Promo sets use "-" as rarity in this app (they have no rarity/pull-rate system)
export const NO_RARITY_SETS = new Set(["P-A", "P-B", "P-C", "SP1"]);

/** "Vol. 3" / "B Series Vol. 3" -> "Volume 3" (naming used by the existing data) */
export const normalizePack = (n) => String(n).replace(/^.*?\bVol\.?\s*(\d+)$/i, "Volume $1");

export const cardId = (code, number) => `${code} ${String(number).padStart(3, "0")}`;

/** The app's "pack" field: "All", one pack name, or a list when the card is in several (not all) packs. */
export function packFor(inPacks, packNames) {
  if (inPacks.length === 1 && packNames.length > 1) return inPacks[0];
  if (inPacks.length > 1 && inPacks.length < packNames.length) return inPacks;
  return "All";
}

/** Tags the dataset can tell us (hand-written tags in the data files are never touched by sync). */
export const tagsFor = (name) => (/\bex\b/i.test(name) ? ["EX"] : []);

/** Name comparison that ignores accents, case and apostrophe style (Farfetch’d == Farfetch'd, Pokemon == Pokémon). */
export const sameName = (a, b) => foldName(a) === foldName(b);
export function foldName(s) {
  return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`´]/g, "'").trim().toLowerCase();
}

// One card per line, same layout as the hand-formatted data files: {"id": "A1 001", "tags": ["EX"], ...}
const jsonValue = (v) => (Array.isArray(v) ? "[" + v.map((x) => JSON.stringify(x)).join(", ") + "]" : JSON.stringify(v));
export const cardLine = (c) => "    {" + Object.entries(c).map(([k, v]) => `${JSON.stringify(k)}: ${jsonValue(v)}`).join(", ") + "}";
