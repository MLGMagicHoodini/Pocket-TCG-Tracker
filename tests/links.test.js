import test from "node:test";
import assert from "node:assert/strict";
import { mergeGroups, groupsByImage, sortGroups } from "../scripts/lib/links.mjs";
import { loadAllSets, readJSON } from "./helpers.js";

test("mergeGroups joins groups that share an id and drops singletons", () => {
  const merged = mergeGroups([["A 1", "B 1"]], [["B 1", "C 1"], ["D 1", "E 1"], ["F 1"]]);
  assert.deepEqual(merged.map((g) => [...g].sort()).sort(), [["A 1", "B 1", "C 1"], ["D 1", "E 1"]]);
});

test("mergeGroups keeps existing manual groups", () => {
  assert.deepEqual(mergeGroups([["B4 107", "B4b 159"]], []), [["B4 107", "B4b 159"]]);
});

test("groupsByImage links only identical images and only known ids", () => {
  const cards = [
    { id: "A1 001", image: "bulba_a.webp" }, { id: "A4b 001", image: "bulba_a.webp" }, // same print
    { id: "A4b 002", image: "bulba_b.webp" },                                        // same name, other art -> not linked
    { id: "X 001", image: "bulba_a.webp" },                                           // not in the app -> ignored
  ];
  assert.deepEqual(groupsByImage(cards, new Set(["A1 001", "A4b 001", "A4b 002"])), [["A1 001", "A4b 001"]]);
});

test("sortGroups orders ids and groups by position in the data files", () => {
  const order = new Map([["A 1", 0], ["B 1", 1], ["C 1", 2], ["D 1", 3]]);
  assert.deepEqual(sortGroups([["D 1", "C 1"], ["B 1", "A 1"]], order), [["A 1", "B 1"], ["C 1", "D 1"]]);
});

test("links.json is consistent with the card data", () => {
  const cards = new Map(loadAllSets().flatMap(({ meta, data }) => data.cards.map((c) => [c.id, { ...c, set: meta.id }])));
  const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase();
  const seen = new Set();
  const groups = readJSON("links.json");
  assert.ok(groups.length > 100, "expected the reprint groups to be generated");
  for (const g of groups) {
    assert.ok(g.length >= 2, JSON.stringify(g));
    for (const id of g) {
      assert.ok(cards.has(id), `${id} does not exist`);
      assert.ok(!seen.has(id), `${id} is in more than one group`);
      seen.add(id);
    }
    assert.equal(new Set(g.map((id) => cards.get(id).set)).size, g.length, `two cards of one set in ${JSON.stringify(g)}`);
    assert.equal(new Set(g.map((id) => fold(cards.get(id).name))).size, 1, `different names in ${JSON.stringify(g)}`);
    assert.equal(new Set(g.map((id) => cards.get(id).rarity)).size, 1, `different rarities in ${JSON.stringify(g)}`);
  }
});

test("Deluxe Pack: Mega reprints are linked to Ruler of the Skies (the original request)", () => {
  const linked = new Map(readJSON("links.json").flatMap((g) => g.map((id) => [id, g])));
  const b4b = loadAllSets().find(({ meta }) => meta.id === "B4b").data.cards;
  const shared = b4b.filter((c) => linked.get(c.id)?.some((id) => id.startsWith("B4 ")));
  assert.ok(shared.length >= 30, `only ${shared.length} B4b cards are linked to B4`);
});
