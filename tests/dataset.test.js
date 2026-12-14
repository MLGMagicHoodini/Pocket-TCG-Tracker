import test from "node:test";
import assert from "node:assert/strict";
import { mapRarity, mapType, packFor, tagsFor, sameName, cardId, cardLine, normalizePack } from "../scripts/lib/dataset.mjs";

test("rarity codes of the dataset map to the app's symbols", () => {
  assert.deepEqual(["C", "U", "R", "RR", "AR", "SR", "SAR", "IM", "UR", "S", "SSR"].map(mapRarity),
    ["♢", "♢♢", "♢♢♢", "♢♢♢♢", "☆", "☆☆", "☆☆", "☆☆☆", "♛", "☼", "☼☼"]);
  assert.equal(mapRarity("nonsense"), null);
});

test("types: dataset element/type -> icon names, unknown falls back to Colorless", () => {
  assert.equal(mapType({ element: "grass" }), "Grass");
  assert.equal(mapType({ type: "tool" }), "Pokémon Tool");
  assert.equal(mapType({ type: "stadium" }), "Stadium");
  assert.equal(mapType({ element: "normal" }), "Colorless");
  assert.equal(mapType({}), "Colorless");
});

test("pack field: All / one pack / several packs", () => {
  assert.equal(packFor(["Mewtwo"], ["Mewtwo", "Pikachu", "Charizard"]), "Mewtwo");
  assert.deepEqual(packFor(["Mewtwo", "Pikachu"], ["Mewtwo", "Pikachu", "Charizard"]), ["Mewtwo", "Pikachu"]);
  assert.equal(packFor(["Mewtwo", "Pikachu", "Charizard"], ["Mewtwo", "Pikachu", "Charizard"]), "All");
  assert.equal(packFor(["Only"], ["Only"]), "All");
});

test("names compare ignoring accents, case and apostrophes", () => {
  assert.ok(sameName("Farfetch'd", "Farfetch’d"));
  assert.ok(sameName("Pokemon Communication", "Pokémon Communication"));
  assert.ok(!sameName("Castform Sunny Form", "Frillish"));
});

test("helpers", () => {
  assert.equal(cardId("B3", 9), "B3 009");
  assert.deepEqual(tagsFor("Mega Absol ex"), ["EX"]);
  assert.deepEqual(tagsFor("Rotom Dex"), []);
  assert.equal(normalizePack("B Series Vol. 3"), "Volume 3");
});

test("cardLine matches the hand-formatted data layout", () => {
  assert.equal(cardLine({ id: "A1 004", name: "Venusaur ex", pack: "Mewtwo", rarity: "♢♢♢♢", tags: ["EX"], type: "Grass" }),
    '    {"id": "A1 004", "name": "Venusaur ex", "pack": "Mewtwo", "rarity": "♢♢♢♢", "tags": ["EX"], "type": "Grass"}');
  // quotes inside values stay escaped (the old regex-based formatter corrupted these)
  assert.equal(JSON.parse(cardLine({ name: 'Say "hi": ok, "x"' }).trim()).name, 'Say "hi": ok, "x"');
});
