import test from "node:test";
import assert from "node:assert/strict";
import * as collection from "../{HASH}/scripts/collection.js";

test("normalizeId fixes the old 4-digit typo and rejects non-strings", () => {
  assert.equal(collection.normalizeId("B2 0012"), "B2 012");
  assert.equal(collection.normalizeId("B2 012"), "B2 012");
  assert.equal(collection.normalizeId("SP1 0-1"), "SP1 0-1");
  assert.equal(collection.normalizeId(42), null);
  assert.equal(collection.normalizeId(null), null);
});

test("parseSaveText accepts card lists and rejects everything else with a readable error", () => {
  assert.deepEqual(collection.parseSaveText('["A1 001","A1 001","B2 0012"]').sort(), ["A1 001", "B2 012"]);
  assert.deepEqual(collection.parseSaveText('["A1 001", 5, null]'), ["A1 001"]);
  assert.throws(() => collection.parseSaveText("this is not json"), /not valid JSON/);
  assert.throws(() => collection.parseSaveText('{"cards": []}'), /list of card ids/);
});

test("linked prints are owned and removed together", () => {
  collection.replaceAll([]);
  collection.setLinks([["B4 107", "B4b 159"]]);
  const seen = [];
  const off = collection.onChange((changed) => seen.push(changed));

  assert.deepEqual(collection.setOwned("B4 107", true).sort(), ["B4 107", "B4b 159"]);
  assert.ok(collection.isOwned("B4b 159"));
  assert.deepEqual(collection.setOwned("B4 107", true), []); // nothing new -> no change, no event
  assert.deepEqual(collection.setOwned("B4b 159", false).sort(), ["B4 107", "B4b 159"]);
  assert.equal(collection.count(), 0);
  assert.equal(seen.length, 2);
  off();
});

test("setLinks expands an existing collection", () => {
  collection.setLinks([]);
  collection.replaceAll(["B4 107"]);
  collection.setLinks([["B4 107", "B4b 159"]]);
  assert.ok(collection.isOwned("B4b 159"));
});

test("applyMany saves once and reports what changed", () => {
  collection.setLinks([]);
  collection.replaceAll(["A1 001"]);
  let events = 0;
  const off = collection.onChange(() => events++);
  // add 002 + 003, "add" 001 (already owned, no change), then remove 001
  const changed = collection.applyMany(["A1 002", "A1 003", "A1 001"], ["A1 001"]);
  assert.equal(events, 1);
  assert.deepEqual(changed.sort(), ["A1 001", "A1 002", "A1 003"]);
  assert.deepEqual([...collection.ownedSet()].sort(), ["A1 002", "A1 003"]);
  off();
});

test("serialize writes a JSON array", () => {
  collection.setLinks([]);
  collection.replaceAll(["A1 001", "A1 002"]);
  assert.deepEqual(JSON.parse(collection.serialize()).sort(), ["A1 001", "A1 002"]);
});
