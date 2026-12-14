import test from "node:test";
import assert from "node:assert/strict";
import { parseTextFilter, makeCardFilter, passesView } from "../{HASH}/scripts/filters.js";

const meta = { standard: 100 };
const card = (id, name, tags = [], rarity = "♢") => ({ id, name, tags, rarity });
const pika = card("A1 001", "Pikachu");
const pikaEx = card("A1 150", "Pikachu ex", ["EX"], "♢♢♢♢");
const bulba = card("A1 002", "Bulbasaur");

test("empty or incomplete filters match everything", () => {
  for (const text of ["", "  ", "!", "tag:", "!tag: "]) {
    assert.equal(parseTextFilter(text), null, JSON.stringify(text));
  }
  assert.ok(makeCardFilter({ text: "" }, meta)(pika));
});

test("name filter is case-insensitive and can be inverted", () => {
  const f = makeCardFilter({ text: "PIKA" }, meta);
  assert.deepEqual([pika, pikaEx, bulba].map(f), [true, true, false]);
  const inv = makeCardFilter({ text: "!pika" }, meta);
  assert.deepEqual([pika, pikaEx, bulba].map(inv), [false, false, true]);
});

test("tag filters", () => {
  const f = makeCardFilter({ text: "tag:ex" }, meta);
  assert.deepEqual([pika, pikaEx].map(f), [false, true]);
  const spaced = makeCardFilter({ text: "tag: Mega EX" }, meta);
  assert.equal(spaced(card("A1 003", "X", ["Mega EX"])), true);
});

test("tag:secret uses the set's standard count", () => {
  const f = makeCardFilter({ text: "tag:secret" }, meta);
  assert.deepEqual([card("A1 100", "a"), card("A1 101", "b")].map(f), [false, true]);
});

test("mission id filter: null = off, [] = nothing", () => {
  assert.equal(makeCardFilter({ ids: null }, meta)(pika), true);
  assert.equal(makeCardFilter({ ids: [] }, meta)(pika), false);
  const f = makeCardFilter({ ids: ["A1 002"], text: "bulba" }, meta);
  assert.deepEqual([pika, bulba].map(f), [false, true]);
});

test("view filter: hide owned and rarity chips (EX matches the tag)", () => {
  const owned = new Set(["A1 001"]);
  assert.equal(passesView(pika, { owned, hideOwned: true }), false);
  assert.equal(passesView(bulba, { owned, hideOwned: true }), true);
  assert.equal(passesView(pikaEx, { owned, rarities: ["♢"] }), false);
  assert.equal(passesView(pikaEx, { owned, rarities: ["♢", "EX"] }), true);
  assert.equal(passesView(pikaEx, { owned, rarities: ["♢♢♢♢"] }), true);
});

test("name search ignores accents, case and apostrophe style", () => {
  const comm = card("A4b 316", "Pokemon Communication");
  const farfetchd = card("A1 198", "Farfetch'd");
  const curly = card("B1a 066", "Clemont’s Backpack");
  const accented = card("X 001", "Pokémon Tool Thing");
  const f = (text) => makeCardFilter({ text }, meta);
  assert.equal(f("Pokémon Communication")(comm), true); // typed with the accent, stored without
  assert.equal(f("pokemon tool")(accented), true);      // typed without, stored with
  assert.equal(f("Farfetch’d")(farfetchd), true);       // curly apostrophe (as in the game) vs straight in the data
  assert.equal(f("farfetch'd")(card("A1 198", "Farfetch’d")), true);
  assert.equal(f("clemont's")(curly), true);
  assert.equal(f("zzz")(comm), false);
});
