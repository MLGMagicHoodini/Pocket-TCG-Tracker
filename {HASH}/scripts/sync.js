// "Sync link": a compact, server-free way to move the collection to another device.
// The owned list is encoded into the URL hash as ranges of card numbers per set, e.g. "A1:1_10.12;B1:5".
import { normalizeIds } from "./collection.js";

export function encodeOwned(ids) {
    const bySet = {};
    for (const id of ids) {
        const i = id.lastIndexOf(" ");
        if (i < 0) continue;
        (bySet[id.slice(0, i)] ??= []).push(id.slice(i + 1));
    }
    return Object.entries(bySet).map(([set, nums]) => {
        const plain = nums.filter(n => /^\d{3}$/.test(n)).map(Number).sort((a, b) => a - b);
        const other = nums.filter(n => !/^\d{3}$/.test(n));
        const parts = [];
        for (let i = 0; i < plain.length;) {
            let j = i;
            while (j + 1 < plain.length && plain[j + 1] === plain[j] + 1) j++;
            parts.push(j > i + 1 ? `${plain[i]}_${plain[j]}` : plain.slice(i, j + 1).join("."));
            i = j + 1;
        }
        return `${set}:${parts.concat(other).join(".")}`;
    }).join(";");
}

export function decodeOwned(text) {
    const ids = [];
    for (const chunk of text.split(";")) {
        const i = chunk.lastIndexOf(":");
        if (i < 0) continue;
        const set = chunk.slice(0, i);
        for (const part of chunk.slice(i + 1).split(".").filter(Boolean)) {
            const range = /^(\d+)_(\d+)$/.exec(part);
            if (range) {
                for (let n = Number(range[1]); n <= Number(range[2]); n++) ids.push(`${set} ${String(n).padStart(3, "0")}`);
            } else if (/^\d+$/.test(part)) {
                ids.push(`${set} ${part.padStart(3, "0")}`);
            } else {
                ids.push(`${set} ${part}`);
            }
        }
    }
    return ids;
}

export function buildSyncUrl(ids, loc = globalThis.location) {
    return loc.origin + loc.pathname + "#sync=" + encodeURIComponent(encodeOwned(ids));
}

/** Card ids carried by a "#sync=..." hash, or null if the hash is not a (valid) sync link. */
export function readSyncHash(hash) {
    if (!hash || !hash.startsWith("#sync=")) return null;
    try {
        return normalizeIds(decodeOwned(decodeURIComponent(hash.slice(6))));
    } catch (err) {
        return null;
    }
}
