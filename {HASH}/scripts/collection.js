// The set of cards the user owns, kept in memory and mirrored to localStorage ("cards", a JSON array of ids).
// "Linked" cards are the same card printed in two sets (see links.json): owning one counts as owning all.
import { getJSON, setJSON } from "./storage.js";

const KEY = "cards";
let owned = new Set();
let groups = new Map(); // card id -> array of every id in its link group (including itself)
const listeners = new Set();

/** Older data had ids like "B2 0012" (typo); normalise those to "B2 012". Returns null for non-strings. */
export function normalizeId(id) {
    return typeof id === "string" ? id.trim().replace(/^(\S+) 0(\d{3})$/, "$1 $2") : null;
}

/** Adds every linked card of the ids given. */
export function expandLinks(ids, groupMap) {
    const out = new Set(ids);
    for (const id of ids) {
        for (const other of groupMap.get(id) ?? []) out.add(other);
    }
    return [...out];
}

export function normalizeIds(ids, groupMap = new Map()) {
    const clean = new Set();
    for (const raw of ids) {
        const id = normalizeId(raw);
        if (id) clean.add(id);
    }
    return expandLinks(clean, groupMap);
}

/** Parses the text of a .sav file. Throws an Error with a readable message when it is not a card list. */
export function parseSaveText(text) {
    let parsed;
    try {
        parsed = JSON.parse(text);
    } catch (err) {
        throw new Error("This file is not a Pocket TCG Tracker save (it is not valid JSON).");
    }
    if (!Array.isArray(parsed)) {
        throw new Error("This file is not a Pocket TCG Tracker save (expected a list of card ids).");
    }
    return normalizeIds(parsed, groups);
}

function persist() {
    return setJSON(KEY, [...owned]);
}

function emit(changed) {
    listeners.forEach(fn => fn(changed));
}

/** Subscribe to ownership changes. `changed` is an array of ids, or null when everything may have changed. */
export function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

function load() {
    const saved = getJSON(KEY, []);
    const list = Array.isArray(saved) ? saved : [];
    const normalized = normalizeIds(list, groups);
    owned = new Set(normalized);
    return normalized.length !== list.length;
}

/** Loads the saved collection (cleaning it up if needed). Call once at startup. */
export function init() {
    if (load()) persist();
}

/** Re-reads storage, e.g. after another tab changed it. */
export function reloadFromStorage() {
    load();
    emit(null);
}

export function setLinks(list) {
    groups = new Map();
    for (const group of list ?? []) {
        if (Array.isArray(group) && group.length > 1) group.forEach(id => groups.set(id, group));
    }
    const expanded = expandLinks([...owned], groups);
    if (expanded.length !== owned.size) {
        owned = new Set(expanded);
        persist();
    }
}

/** The live set of owned ids. Treat it as read-only. */
export function ownedSet() {
    return owned;
}

/** Ids of the other prints of the same card (same card reprinted in another set), or [] */
export function linkedIds(id) {
    return (groups.get(id) ?? []).filter(other => other !== id);
}

export function isOwned(id) {
    return owned.has(id);
}

export function count() {
    return owned.size;
}

/** Marks a card (and its linked prints) as owned or not. Returns the ids that actually changed. */
export function setOwned(id, value) {
    return applyMany(value ? [id] : [], value ? [] : [id]);
}

/** Adds and removes several cards at once (one save, one notification). Returns the ids that changed. */
export function applyMany(add = [], remove = []) {
    const changed = [];
    for (const id of add) {
        for (const g of groups.get(id) ?? [id]) {
            if (!owned.has(g)) {
                owned.add(g);
                changed.push(g);
            }
        }
    }
    for (const id of remove) {
        for (const g of groups.get(id) ?? [id]) {
            if (owned.delete(g)) changed.push(g);
        }
    }
    if (changed.length) {
        persist();
        emit(changed);
    }
    return changed;
}

/** Replaces the whole collection (import / sync link). */
export function replaceAll(ids) {
    owned = new Set(normalizeIds(ids, groups));
    persist();
    emit(null);
}

/** JSON text of the collection, as written to .sav files. */
export function serialize() {
    return JSON.stringify([...owned]);
}
