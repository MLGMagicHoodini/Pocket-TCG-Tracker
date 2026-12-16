// Sanity-checks the data files. Exits non-zero on errors so CI fails before a bad deploy.
// Errors = things that break the app. Warnings = suspicious data worth a look.
import { existsSync, readFileSync } from "node:fs";
import { RARITIES, TYPE_ICON_ALIAS } from "../{HASH}/scripts/config.js";

const D = "{HASH}";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const expansions = read(`${D}/expansions.json`);
const errors = [], warnings = [];
const allIds = new Set();
const pending = []; // mission refs are checked after every set is loaded (missions may reference other sets)
const isPromo = (meta) => /^(P-|SP)/i.test(meta.id);
const hasIcon = (type) => existsSync(`${D}/images/icons/${TYPE_ICON_ALIAS[type] ?? type}.png`);

for (const meta of expansions) {
  let data;
  try { data = read(meta.location); } catch (e) { errors.push(`${meta.name}: cannot read ${meta.location} (${e.message})`); continue; }
  const ids = new Set();
  const packNames = new Set(data.packs.map(p => p.name));

  for (const c of data.cards) {
    if (ids.has(c.id)) errors.push(`${meta.name}: duplicate card ${c.id}`);
    ids.add(c.id); allIds.add(c.id);
    if (!c.id.startsWith(meta.id + " ")) warnings.push(`${meta.name}: ${c.id} does not start with "${meta.id} "`);
    if (!RARITIES.includes(c.rarity)) errors.push(`${meta.name}: ${c.id} unknown rarity ${JSON.stringify(c.rarity)}`);
    if (!hasIcon(c.type)) errors.push(`${meta.name}: ${c.id} ${c.name} has type "${c.type}" but there is no icon for it (add images/icons/${c.type}.png or an alias in config.js)`);
    if (!Array.isArray(c.tags)) warnings.push(`${meta.name}: ${c.id} has no tags array`);
    else {
      if (c.tags.some(t => typeof t !== "string" || t.trim() === "")) warnings.push(`${meta.name}: ${c.id} ${c.name} has an empty tag`);
      const isEx = /\bex\b/i.test(c.name);
      if (isEx && !c.tags.includes("EX")) warnings.push(`${meta.name}: ${c.id} ${c.name} is an ex card without the EX tag (tag:ex / EX filter miss it)`);
      if (!isEx && c.tags.includes("EX")) warnings.push(`${meta.name}: ${c.id} ${c.name} has the EX tag but no "ex" in its name (intended?)`);
    }
    for (const pk of [].concat(c.pack)) if (pk !== "All" && !packNames.has(pk)) warnings.push(`${meta.name}: ${c.id} pack "${pk}" not in packs list`);
  }

  for (const m of data.missions) {
    if (!Array.isArray(m.requirements)) { warnings.push(`${meta.name}: empty/invalid mission entry ${JSON.stringify(m)} (ignored by the app)`); continue; }
    for (const r of m.requirements) for (const id of r.ids) pending.push({ meta, m, r, id });
  }

  // "standard" = number of non-secret cards (the app's tag:secret filter uses it)
  if (!isPromo(meta)) {
    const nums = data.cards.filter(c => /^♢+$/.test(c.rarity)).map(c => parseInt(c.id.slice(c.id.lastIndexOf(" ") + 1), 10));
    const highest = Math.max(...nums);
    if (nums.length && meta.standard !== highest) warnings.push(`${meta.name}: expansions.json says standard=${meta.standard}, but the highest diamond card is #${highest}`);
  }

  // Pull rates: every slot should add up to 100%, and a rate needs cards of that rarity in the pack
  const pool = {};
  for (const c of data.cards) {
    const names = c.pack === "All" ? [...packNames] : [].concat(c.pack);
    for (const n of names) (pool[n] ??= {})[c.rarity] = (pool[n]?.[c.rarity] ?? 0) + 1;
  }
  for (const p of data.packs) {
    const rows = Object.entries(p.rarities ?? {});
    if (!rows.some(([, slots]) => slots.some(x => x > 0))) continue; // no rates (promos / not filled in yet)
    // Shiny rates (B-series) approximate the optional 6th card of the "+1" pack, so they are extra mass on top of the
    // 5 normal slots. A slot is fine if it adds up to 100% either with or without the shiny rarities.
    const SHINY = new Set(["☼", "☼☼"]);
    const slotSum = (i, skipShiny) => rows.reduce((sum, [rarity, slots]) => sum + (skipShiny && SHINY.has(rarity) ? 0 : slots[i] ?? 0), 0);
    const off = [0, 1, 2, 3, 4].map(i => [i + 1, slotSum(i, false), slotSum(i, true)])
      .filter(([, withShiny, without]) => Math.abs(withShiny - 1) > 0.005 && Math.abs(without - 1) > 0.005);
    if (off.length) warnings.push(`${meta.name}: pack "${p.name}" pull rates: ${off.map(([slot, sum]) => `slot ${slot} adds up to ${(sum * 100).toFixed(2)}%`).join(", ")} (should be 100%)`);
    for (const [rarity, slots] of rows) {
      if (slots.some(x => x > 0) && !pool[p.name]?.[rarity]) warnings.push(`${meta.name}: pack "${p.name}" has a pull rate for ${rarity} but no ${rarity} cards (rate is ignored)`);
    }
  }
}

const nameOf = new Map();
for (const meta of expansions) for (const c of read(meta.location).cards) nameOf.set(c.id, c.name);
const baseName = (n) => String(n).replace(/\s+ex$/i, "").trim().toLowerCase();
const seenReq = new Set();
for (const { meta, m, r, id } of pending) {
  if (!allIds.has(id)) errors.push(`${meta.name}: mission "${m.name}" / "${r.display}" references unknown card ${id}`);
  // A requirement accepts several prints of ONE card (or the card and its ex version). Ids that point at
  // differently named cards are almost always typos (e.g. an alt-art number that is off by a constant).
  if (!seenReq.has(r)) {
    seenReq.add(r);
    const names = new Set(r.ids.map(i => baseName(nameOf.get(i))).filter(n => n && n !== "undefined"));
    if (names.size > 1 && !/\b(any|or)\b|\//i.test(r.display))
      warnings.push(`${meta.name}: mission "${m.name}" / "${r.display}" accepts different cards: ${r.ids.map(i => `${i} ${nameOf.get(i)}`).join(", ")}`);
  }
}

try {
  const byId = new Map();
  for (const meta of expansions) for (const c of read(meta.location).cards) byId.set(c.id, c);
  const seen = new Set();
  for (const group of read(`${D}/links.json`)) {
    if (!Array.isArray(group) || group.length < 2) { errors.push(`links.json: group ${JSON.stringify(group)} needs at least 2 ids`); continue; }
    for (const id of group) {
      if (seen.has(id)) errors.push(`links.json: card ${id} is in more than one group`);
      seen.add(id);
      if (!byId.has(id)) warnings.push(`links.json: card ${id} not in the data (yet?)`);
    }
    const rarities = new Set(group.map((id) => byId.get(id)?.rarity));
    if (rarities.size > 1) warnings.push(`links.json: ${JSON.stringify(group)} have different rarities`);
    const names = new Set(group.map((id) => String(byId.get(id)?.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase()));
    if (names.size > 1) warnings.push(`links.json: ${JSON.stringify(group)} have different names (a wrong link makes ticking one card tick another)`);
    const setIds = group.map((id) => id.slice(0, id.lastIndexOf(" ")));
    if (new Set(setIds).size < group.length) warnings.push(`links.json: ${JSON.stringify(group)} has two cards of the same set`);
  }
} catch (e) { warnings.push(`links.json not checked: ${e.message}`); }

for (const m of read(`${D}/global.json`).missions) for (const r of m.requirements) for (const id of r.ids)
  if (!allIds.has(id)) warnings.push(`global: "${m.name}" / "${r.display}" references unknown card ${id}`);

warnings.forEach(w => console.warn("warn:", w));
errors.forEach(e => console.error("ERROR:", e));
console.log(`${expansions.length} expansions, ${allIds.size} cards, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
