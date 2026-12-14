// Loading of the JSON data files (sets list, per-set cards/packs/missions, card links) with caching.
import {BASE} from "./config.js";

const cache = new Map();           // set location -> Promise of the set's data
export const cardIndex = new Map(); // card id -> card, filled as sets load (lets missions price cards from other sets)

async function fetchJSON(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} while fetching ${url}`);
    return response.json();
}

export function loadExpansions() {
    return fetchJSON(`${BASE}/expansions.json`);
}

export function loadLinks() {
    return fetchJSON(`${BASE}/links.json`).catch(() => []);
}

export function loadSet(meta) {
    if (!cache.has(meta.location)) {
        const promise = fetchJSON(meta.location).then(data => {
            data.cards.forEach(card => cardIndex.set(card.id, card));
            return data;
        });
        cache.set(meta.location, promise);
        promise.catch(() => cache.delete(meta.location)); // allow a retry after a failure
    }
    return cache.get(meta.location);
}

/** Loads every set (failures are logged and skipped). Resolves to a Map of set name -> data. */
export async function loadAllSets(expansions) {
    const result = new Map();
    await Promise.all(expansions.map(async meta => {
        try {
            result.set(meta.name, await loadSet(meta));
        } catch (err) {
            console.warn(`Unable to load ${meta.name}:`, err);
        }
    }));
    return result;
}
