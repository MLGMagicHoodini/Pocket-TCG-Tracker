import test from "node:test";
import assert from "node:assert/strict";
import { summarize, poolCounts, chanceFromSlots, chanceInPacks, bestPack, packHasRates, requirementStatus, missionProgress } from "../{HASH}/scripts/stats.js";
import { loadAllSets } from "./helpers.js";

const rates = (r) => ({ "♢": [1, 1, 1, 0, 0], "♢♢": [0, 0, 0, ...r] });
const data = {
  packs: [
    { name: "Left", rarities: rates([0.9, 0.6]) },
    { name: "Right", rarities: rates([0.5, 0.5]) },
  ],
  cards: [
    { id: "T 001", rarity: "♢", pack: "Left" },
    { id: "T 002", rarity: "♢", pack: "Right" },
    { id: "T 003", rarity: "♢♢", pack: "Left" },
    { id: "T 004", rarity: "♢♢", pack: "All" },
    { id: "T 005", rarity: "♢♢", pack: ["Left", "Right"] },
  ],
};

test("pool counts are per pack and rarity", () => {
  const pools = poolCounts(data);
  assert.deepEqual(pools.Left, { "♢": 1, "♢♢": 3 });
  assert.deepEqual(pools.Right, { "♢": 1, "♢♢": 2 }); // T004 (All) and T005
});

test("chance maths", () => {
  assert.ok(Math.abs(chanceFromSlots([0.5, 0.5, 0, 0, 0]) - 0.75) < 1e-12);
  assert.ok(Math.abs(chanceInPacks(0.5, 2) - 0.75) < 1e-12);
  assert.equal(chanceFromSlots([0, 0, 0, 0, 0]), 0);
});

test("summary counts owned/missing and computes pack odds", () => {
  const s = summarize(data, new Set(["T 001"]));
  assert.deepEqual(s.total, { cards: 5, have: 1, missing: 4 });
  assert.deepEqual(s.any, { cards: 1, have: 0, missing: 1 });
  const left = s.packs.find((p) => p.name === "Left");
  assert.equal(left.cards, 4); // T001, T003, T004 (All), T005
  assert.equal(left.have, 1);
  // missing in Left: three ♢♢ cards, pool of 3 -> each 1/3 of slot 4 (0.9) and slot 5 (0.6)
  const slot4 = 3 * (0.9 / 3), slot5 = 3 * (0.6 / 3);
  assert.ok(Math.abs(left.chance - (1 - (1 - slot4) * (1 - slot5))) < 1e-12);
});

test("the include filter narrows the report but not the pools", () => {
  const only = summarize(data, new Set(), { include: (c) => c.id === "T 003" });
  assert.equal(only.total.cards, 1);
  const left = only.packs.find((p) => p.name === "Left");
  // one missing ♢♢ card, but the pool still has 3 of them
  assert.ok(Math.abs(left.chance - (1 - (1 - 0.9 / 3) * (1 - 0.6 / 3))) < 1e-12);
});

test("unreleased cards can be excluded", () => {
  const withUnreleased = { ...data, cards: [...data.cards, { id: "T 006", rarity: "♢", pack: "Left", unreleased: true }] };
  const s = summarize(withUnreleased, new Set(), { countCard: (c) => !c.unreleased });
  assert.equal(s.total.cards, 5);
});

test("zero placeholder rates (promo packs) do not count as pull rates", () => {
  assert.equal(packHasRates({ rarities: { "-": [0, 0, 0, 0, 0] } }), false);
  assert.equal(packHasRates({ rarities: {} }), false);
  assert.equal(packHasRates({ name: "x" }), false);
  assert.equal(packHasRates({ rarities: { "♢": [1, 0, 0, 0, 0] } }), true);
});

test("best pack needs two rated packs and a clear winner", () => {
  assert.equal(bestPack([{ name: "A", hasRates: true, chance: 0.2, missing: 3 }]), null);
  assert.equal(bestPack([{ name: "A", hasRates: true, chance: 0.2, missing: 3 }, { name: "B", hasRates: true, chance: 0.2, missing: 3 }]), null);
  assert.equal(bestPack([{ name: "A", hasRates: true, chance: 0.3, missing: 3 }, { name: "B", hasRates: true, chance: 0.2, missing: 3 }]), "A");
  assert.equal(bestPack([{ name: "A", hasRates: true, chance: 0.3, missing: 0 }, { name: "B", hasRates: true, chance: 0.2, missing: 3 }]), null);
});

test("mission requirements price cards from OTHER sets (regression: used to show Not Craftable)", () => {
  const index = new Map([
    ["B2 010", { id: "B2 010", rarity: "♢♢♢" }],
    ["B1a 011", { id: "B1a 011", rarity: "☆" }],
    ["P-A 001", { id: "P-A 001", rarity: "-" }],
  ]);
  const own = new Set();
  assert.deepEqual(requirementStatus({ ids: ["B1a 011"] }, own, index), { held: false, cost: 400, cheapest: "B1a 011" });
  assert.equal(requirementStatus({ ids: ["B1a 011", "B2 010"] }, own, index).cost, 150); // cheapest print
  assert.equal(requirementStatus({ ids: ["P-A 001"] }, own, index).cost, null); // promo: not craftable
  assert.equal(requirementStatus({ ids: ["B2 999"] }, own, index).cost, null); // unknown card
  assert.deepEqual(requirementStatus({ ids: ["B1a 011", "B2 010"] }, new Set(["B2 010"]), index), { held: true, cost: 0, cheapest: null });
});

test("mission progress totals", () => {
  const index = new Map([["A", { rarity: "♢" }], ["B", { rarity: "♢♢" }], ["C", { rarity: "-" }]]);
  const m = { requirements: [{ ids: ["A"] }, { ids: ["B"] }, { ids: ["C"] }] };
  const p = missionProgress(m, new Set(["A"]), index);
  assert.deepEqual({ held: p.held, total: p.total, cost: p.cost, uncraftable: p.uncraftable }, { held: 1, total: 3, cost: 70, uncraftable: 1 });
});

test("real data: no set produces odds above 100%, and promo sets report no rates", () => {
  for (const { meta, data: d } of loadAllSets()) {
    const s = summarize(d, new Set());
    for (const p of s.packs) assert.ok(p.chance >= 0 && p.chance <= 1 + 1e-9, `${meta.id} ${p.name}: ${p.chance}`);
    if (/^(P-|SP)/.test(meta.id)) assert.equal(s.hasRates, false, meta.id);
  }
});
