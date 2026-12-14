import test from "node:test";
import assert from "node:assert/strict";
import { encodeOwned, decodeOwned, readSyncHash } from "../{HASH}/scripts/sync.js";
import { loadAllSets } from "./helpers.js";

const sorted = (a) => [...a].sort();

test("encode/decode round-trips small collections", () => {
  const ids = ["A1 001", "A1 002", "A1 003", "A1 010", "B2 150", "P-A 001", "SP1 0-1"];
  assert.deepEqual(sorted(decodeOwned(encodeOwned(ids))), sorted(ids));
});

test("consecutive numbers are written as a range", () => {
  assert.equal(encodeOwned(["A1 001", "A1 002", "A1 003", "A1 004"]), "A1:1_4");
  assert.equal(encodeOwned(["A1 001", "A1 002"]), "A1:1.2");
});

test("every card id in the real data survives a round trip", () => {
  const ids = loadAllSets().flatMap(({ data }) => data.cards.map((c) => c.id));
  assert.ok(ids.length > 4000);
  assert.deepEqual(sorted(decodeOwned(encodeOwned(ids))), sorted(ids));
});

test("sync links are shorter than the plain list", () => {
  const ids = loadAllSets().flatMap(({ data }) => data.cards.map((c) => c.id));
  assert.ok(encodeOwned(ids).length < JSON.stringify(ids).length / 5);
});

test("readSyncHash ignores other hashes and bad input", () => {
  assert.equal(readSyncHash(""), null);
  assert.equal(readSyncHash("#something"), null);
  assert.deepEqual(readSyncHash("#sync=A1%3A1_3"), ["A1 001", "A1 002", "A1 003"]);
  assert.deepEqual(readSyncHash("#sync=%E0%A4%A"), null); // malformed percent-encoding
});
