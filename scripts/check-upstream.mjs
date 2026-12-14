// Compares the cards in {HASH}/expansions/*.json with the open dataset and reports cards that differ.
// sync-data.mjs only ADDS missing cards and never touches existing ones, so a card that was wrong when it was
// first added (or was corrected upstream later) stays wrong until someone notices. This finds them.
//
// Usage:  node scripts/check-upstream.mjs                report differences (exit code 1 if any card differs)
//         node scripts/check-upstream.mjs --fix B3,P-A   also correct name / rarity / type of the differing cards
//                                                        of the listed sets (or "all"); tags are recomputed when
//                                                        the name changes. Sets you do not list are left alone.
//         node scripts/check-upstream.mjs --from ./dir   read the dataset from a local directory
//
// Checked: name, rarity, type. Not checked: pack (hand-written data names single packs, the sync writes "All"),
// tags, missions, pull rates. Differences that are only accents or apostrophe style are ignored, as are the cards
// listed in scripts/upstream-ignore.json.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { load, mapRarity, mapType, SET_ALIASES, NO_RARITY_SETS, cardId, sameName, tagsFor, cardLine } from "./lib/dataset.mjs";

const D = "{HASH}";
const args = process.argv.slice(2);
const fromDir = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
const fixSets = new Set(args.includes("--fix") ? args[args.indexOf("--fix") + 1].split(",") : []);
const fixing = (id) => fixSets.has("all") || fixSets.has(id);

const upstream = await load("cards.extra.json", fromDir).catch(() => load("cards.json", fromDir));
const toLocalCode = (c) => SET_ALIASES[c] ?? c;
const upstreamById = new Map(upstream.map((c) => [cardId(toLocalCode(c.set), c.number), c]));

// Cards that intentionally differ from the dataset (with the reason), so only real problems are reported
const ignore = existsSync("scripts/upstream-ignore.json") ? JSON.parse(readFileSync("scripts/upstream-ignore.json", "utf8")) : {};
const expansions = JSON.parse(readFileSync(`${D}/expansions.json`, "utf8"));
let drifted = 0, fixed = 0;

for (const meta of expansions) {
  const file = meta.location;
  const text = readFileSync(file, "utf8");
  const data = JSON.parse(text);
  const changes = []; // {card, up, fields[]}
  for (const card of data.cards) {
    const up = upstreamById.get(card.id);
    if (!up) continue; // promo numbering differs upstream (e.g. SP1 "0-1" vs "-01"): not comparable
    const fields = [];
    if (!sameName(card.name, up.name)) fields.push("name");
    if (!NO_RARITY_SETS.has(meta.id) && mapRarity(up.rarity) !== card.rarity) fields.push("rarity");
    if (mapType(up) !== card.type) fields.push("type");
    const skip = ignore[card.id]?.fields ?? [];
    const real = fields.filter((f) => !skip.includes(f));
    if (real.length) changes.push({ card, up, fields: real });
  }
  if (!changes.length) continue;
  drifted += changes.length;
  console.log(`\n${meta.id} ${meta.name}: ${changes.length} card(s) differ from the dataset`);
  for (const { card, up, fields } of changes) {
    const was = `${card.name} ${card.rarity} ${card.type}`;
    const now = `${up.name} ${mapRarity(up.rarity) ?? up.rarity} ${mapType(up)}`;
    console.log(`  ${card.id.padEnd(9)} [${fields.join(",")}]  local: ${was}   dataset: ${now}`);
  }

  if (!fixing(meta.id)) continue;
  // --- fix this set ---
  for (const { card, up, fields } of changes) {
    if (fields.includes("name")) { card.name = up.name; card.tags = tagsFor(up.name); }
    if (fields.includes("rarity")) card.rarity = mapRarity(up.rarity);
    if (fields.includes("type")) card.type = mapType(up);
  }
  const lines = text.split("\n");
  const at = new Map(changes.map(({ card }) => [card.id, lines.findIndex((l) => l.includes(`{"id": ${JSON.stringify(card.id)},`))]));
  if ([...at.values()].every((i) => i >= 0)) {
    // hand-formatted file (one card per line): replace only those lines, keep everything else byte-identical
    for (const [id, i] of at) lines[i] = cardLine(data.cards.find((c) => c.id === id)) + (lines[i].trimEnd().endsWith(",") ? "," : "");
    writeFileSync(file, lines.join("\n"));
  } else {
    writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  }
  fixed += changes.length;
  console.log(`  -> corrected ${changes.length} card(s) in ${file}`);
}

if (!drifted) console.log("All cards match the dataset.");
else console.log(`\n${drifted} card(s) differ from the dataset` + (fixed ? `, ${fixed} corrected.` : ". Review above; correct sets with --fix <SET,SET>."));
process.exit(drifted - fixed > 0 ? 1 : 0);
