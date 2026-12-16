// Builds {HASH}/links.json: cards that are the SAME card printed in several sets (Deluxe Pack reprints, etc.).
// In the app, ticking one of them ticks all of them.
//
// The dataset gives every card an image file name. Cards that share the image file are the same print (checked on the
// whole dataset: shared images never have different names or rarities), while a different image = a different card,
// even with the same name (e.g. the many Bulbasaurs). Existing groups in links.json are kept and merged.
//
// Usage:  node scripts/sync-links.mjs            update links.json
//         node scripts/sync-links.mjs --dry      show what would change
//         node scripts/sync-links.mjs --from ./dir
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { load, SET_ALIASES, cardId } from "./lib/dataset.mjs";
import { groupsByImage, mergeGroups, sortGroups } from "./lib/links.mjs";

const D = "{HASH}";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const fromDir = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;

// Local cards, in file order (used as the sort order and to ignore cards the app does not have)
const order = new Map();
for (const meta of JSON.parse(readFileSync(`${D}/expansions.json`, "utf8"))) {
  for (const card of JSON.parse(readFileSync(meta.location, "utf8")).cards) order.set(card.id, order.size);
}

const upstream = await load("cards.extra.json", fromDir).catch(() => load("cards.json", fromDir));
const found = groupsByImage(
  upstream.map((c) => ({ id: cardId(SET_ALIASES[c.set] ?? c.set, c.number), image: c.image })),
  new Set(order.keys()),
);

const file = `${D}/links.json`;
const existing = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
const merged = sortGroups(mergeGroups(existing, found), order);

const key = (g) => g.join("|");
const before = new Set(existing.map(key));
const added = merged.filter((g) => !before.has(key(g)));
const lost = existing.filter((g) => !new Set(merged.map(key)).has(key(g)) && !merged.some((m) => g.every((id) => m.includes(id))));

console.log(`${found.length} reprint groups in the dataset; links.json: ${existing.length} -> ${merged.length} groups ` +
  `(${added.length} new/changed, ${merged.flat().length} cards linked)`);
if (lost.length) console.warn("warn: existing groups not covered by the result:", JSON.stringify(lost));
if (dry) process.exit(0);

writeFileSync(file, "[\n" + merged.map((g) => "  " + JSON.stringify(g).replace(/","/g, '", "')).join(",\n") + "\n]\n");
console.log(`wrote ${file}`);
