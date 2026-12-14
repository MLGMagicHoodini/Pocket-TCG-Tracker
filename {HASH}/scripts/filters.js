// Card-list filtering: the name/tag search box, mission filters, and the rarity chips / "hide owned" view.

/** Lower-cases and removes accents and apostrophe styles, so "pokemon" finds "Pokémon" and "farfetch'd" finds "Farfetch’d". */
export function foldText(s) {
    return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019`\u00b4]/g, "'").toLowerCase();
}

const normTag = (tag) => String(tag).trim().toLowerCase().replace(/\s+/g, "_");

function cardNumber(card) {
    const n = parseInt(card.id.slice(card.id.lastIndexOf(" ") + 1), 10);
    return Number.isFinite(n) ? n : 0;
}

/**
 * Parses the search box. Supported: "pika" (name contains), "!pika" (name does not contain),
 * "tag:ex" / "!tag:ex" (card has the tag), "tag:secret" (card number above the set's standard count).
 * Returns null when the text is empty (= no filtering).
 */
export function parseTextFilter(text) {
    let s = foldText(text).trim();
    const invert = s.startsWith("!");
    if (invert) s = s.slice(1).trim();
    if (s.startsWith("tag:")) {
        const value = normTag(s.slice(4));
        return value ? {invert, kind: "tag", value} : null;
    }
    return s ? {invert, kind: "name", value: s} : null;
}

export function matchesTextFilter(card, meta, parsed) {
    if (!parsed) return true;
    let hit;
    if (parsed.kind === "tag") {
        hit = parsed.value === "secret"
            ? cardNumber(card) > (meta?.standard ?? Infinity)
            : (card.tags ?? []).some(tag => normTag(tag) === parsed.value);
    } else {
        hit = foldText(card.name).includes(parsed.value);
    }
    return parsed.invert ? !hit : hit;
}

/**
 * Builds the predicate for the current filter state: `text` is the search box, `ids` an optional list of card ids
 * (from a mission). `ids: null` = no id filter, `ids: []` = match nothing.
 */
export function makeCardFilter({text = "", ids = null} = {}, meta) {
    const parsed = parseTextFilter(text);
    const idSet = ids ? new Set(ids) : null;
    return (card) => (!idSet || idSet.has(card.id)) && matchesTextFilter(card, meta, parsed);
}

/** Rarity chips + "hide owned". Only affects the card list, never the pack statistics. */
export function passesView(card, {owned, hideOwned = false, rarities = []}) {
    if (hideOwned && owned.has(card.id)) return false;
    if (rarities.length === 0) return true;
    if (rarities.includes(card.rarity)) return true;
    return rarities.includes("EX") && Array.isArray(card.tags) && card.tags.includes("EX");
}
