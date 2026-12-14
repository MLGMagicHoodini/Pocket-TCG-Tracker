// Pulls card data from the open-source dataset https://github.com/flibustier/pokemon-tcg-pocket-database (MIT)
// and merges it into {HASH}/expansions/*.json + expansions.json.
//
//  * New sets are created automatically (cards, pack names, standard count).
//  * Existing sets only get cards that are missing; hand-written fields (missions, pack pull rates,
//    card tags, anything already present) are NEVER overwritten. To find (and fix) existing cards that
//    differ from the dataset, use scripts/check-upstream.mjs.
//
// Usage:  node scripts/sync-data.mjs                 (downloads the dataset from GitHub, jsDelivr as fallback)
//         node scripts/sync-data.mjs --from ./dir    (reads cards.extra.json + sets.json from a local dir)
//         node scripts/sync-data.mjs --dry           (print what would change, write nothing)
import { readFileSync, writeFileSync } from "node:fs";
import { load as loadFile, CODES, mapRarity, mapType, SET_ALIASES, NO_RARITY_SETS, normalizePack, cardId, packFor, tagsFor, cardLine } from "./lib/dataset.mjs";

const D = "{HASH}";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const fromDir = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
const load = (name) => loadFile(name, fromDir);

const cards = await load("cards.extra.json").catch(() => load("cards.json"));
const sets = await load("sets.json");
const setList = Array.isArray(sets) ? sets : Object.values(sets).flat(); // may be grouped by series
console.log(`dataset has ${setList.length} sets: ${setList.map((x) => x.code ?? x.id).join(", ")}`);
// Pull rates are optional: if they can't be loaded, new sets simply get no odds columns.
const pullRates = await load("pullRates.json").catch((e) => { console.warn("warn: no pull rates:", e.message); return {}; });

/**
 * Builds the app's per-slot rarity table ({symbol: [slot1..slot5]}, fractions) from the dataset's
 * "Regular Pack" (the app ignores the 0.05% rare/god packs). Returns null if it doesn't fit 5 slots.
 */
function buildRates(datasetCode) {
  const pack = pullRates[datasetCode]?.["Regular Pack"];
  if (!pack?.slots) return null;
  const keys = Object.keys(pack.slots).sort((a, b) => Number(a) - Number(b));
  if (keys.length !== 5) { problems.push(`${datasetCode}: Regular Pack has ${keys.length} slots, expected 5; no rates added`); return null; }
  const out = {};
  keys.forEach((k, i) => {
    for (const [code, pct] of Object.entries(pack.slots[k])) {
      const sym = CODES[code];
      if (!sym) { if (!unknownRateCodes.has(code)) { unknownRateCodes.add(code); problems.push(`${datasetCode}: unknown rate code "${code}" ignored`); } continue; }
      out[sym] ??= [0, 0, 0, 0, 0];
      out[sym][i] = Math.round((out[sym][i] + pct / 100) * 1e6) / 1e6;
    }
  });
  return out;
}
const unknownRateCodes = new Set();

const expansions = JSON.parse(readFileSync(`${D}/expansions.json`, "utf8"));

const problems = [];
let added = 0, createdSets = 0;

for (const set of setList) {
  const datasetCode = set.code ?? set.id;
  const code = SET_ALIASES[datasetCode] ?? datasetCode;
  const setCards = cards.filter((c) => c.set === datasetCode);
  if (!setCards.length) continue;

  const packNames = (set.packs ?? []).map((p) => normalizePack(typeof p === "string" ? p : p.name?.en ?? p.name));
  let meta = expansions.find((e) => e.id === code);
  const file = meta ? meta.location : `${D}/expansions/${code.toLowerCase()}.json`;
  let data, isNew = false;
  if (meta) data = JSON.parse(readFileSync(file, "utf8"));
  else {
    isNew = true;
    const name = typeof set.name === "string" ? set.name : set.name?.en ?? code;
    meta = { name, id: code, location: `{HASH}/expansions/${code.toLowerCase()}.json`, standard: setCards.length };
    data = { missions: [], packs: packNames.map((name) => ({ name, rarities: {} })), cards: [] };
  }

  const have = new Set(data.cards.map((c) => c.id));
  const before = data.cards.length;
  const newCards = [], newPacks = [];
  for (const c of setCards) {
    const id = cardId(code, c.number);
    if (have.has(id)) continue;
    const rarity = NO_RARITY_SETS.has(code) ? "-" : mapRarity(c.rarity);
    if (!rarity) { problems.push(`${id} ${c.name}: unknown rarity ${JSON.stringify(c.rarity)}`); continue; }
    const inPacks = (c.packs ?? []).map(normalizePack);
    const pack = packFor(inPacks, packNames);
    for (const pn of inPacks) if (!data.packs.some((p) => p.name === pn)) { newPacks.push(pn); data.packs.push({ name: pn, rarities: {} }); }
    const card = { id, name: c.name, pack, rarity, tags: tagsFor(c.name), type: mapType(c) };
    newCards.push(card);
    data.cards.push(card);
    added++;
  }
  // Only touch files that actually gained cards, so existing hand-formatted data stays untouched
  // Fill in pull rates for packs that have none (never overwrites existing rates)
  const emptyPacks = data.packs.filter((p) => !p.rarities || Object.keys(p.rarities).length === 0);
  const rates = emptyPacks.length && !NO_RARITY_SETS.has(code) ? buildRates(datasetCode) : null;
  const ratesAdded = !!rates;
  if (rates) emptyPacks.forEach((p) => (p.rarities = structuredClone(rates)));
  if (data.cards.length === before && !ratesAdded) continue; // nothing new (also never register an empty new set)
  if (isNew) {
    if (!NO_RARITY_SETS.has(code)) {
      // "standard" = highest card number that is a diamond rarity (everything above is a secret/alt-art card)
      const nums = data.cards.filter((c) => /^\u2662+$/.test(c.rarity)).map((c) => parseInt(c.id.slice(-3), 10));
      if (nums.length) meta.standard = Math.max(...nums);
    }
    createdSets++;
    expansions.push(meta);
    console.log(`+ new set ${code} "${meta.name}" (${data.cards.length} cards, packs: ${packNames.join(", ") || "none"})`);
  } else console.log(`~ ${code}: +${data.cards.length - before} cards`);
  if (dry) continue;
  newCards.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  let text = isNew ? null : readFileSync(file, "utf8");
  const packsEnd = '\n  ],\n  "cards": [';
  if (!ratesAdded && text && text.includes(packsEnd) && text.trimEnd().endsWith("\n  ]\n}")) {
    // Insert text in place so the existing hand-formatted file keeps its layout (small git diffs)
    if (newPacks.length)
      text = text.replace(packsEnd, newPacks.map((n) => `,\n    {"name": ${JSON.stringify(n)}, "rarities": {}}`).join("") + packsEnd);
    const end = text.lastIndexOf("\n  ]\n}");
    text = text.slice(0, end) + newCards.map((c) => ",\n" + cardLine(c)).join("") + text.slice(end);
    writeFileSync(file, text);
  } else {
    data.cards.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  }
}
if (!dry && createdSets > 0) writeFileSync(`${D}/expansions.json`, "[\n" + expansions.map((e) => "  " + JSON.stringify(e)).join(",\n") + "\n]\n");

problems.forEach((p) => console.warn("warn:", p));
console.log(`${dry ? "[dry run] " : ""}${createdSets} new sets, ${added} new cards, ${problems.length} warnings`);
