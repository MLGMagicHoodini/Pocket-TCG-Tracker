// Pull odds and mission maths. Pure functions: no DOM, no storage, easy to test.
import { CRAFT_COST } from "./config.js";

const SLOTS = 5;

/** Names of the packs a card can be pulled from. `pack` is "All", a pack name, or an array of pack names. */
export function cardPacks(card, data) {
    const pack = card.pack;
    if (pack === "All") return data.packs.map(p => p.name);
    return Array.isArray(pack) ? pack : [pack];
}

/** Chance of at least one new card in a pack, given the per-slot chances of a new card. */
export function chanceFromSlots(slots) {
    return 1 - slots.reduce((acc, p) => acc * (1 - p), 1);
}

/** Chance of at least one new card in `n` packs (assumes the same odds every pack). */
export function chanceInPacks(chance, n = 10) {
    return 1 - Math.pow(1 - chance, n);
}

/** A pack has pull rates when at least one slot has a non-zero rate (promo packs only hold zero placeholders). */
export function packHasRates(pack) {
    return Object.values(pack.rarities ?? {}).some(slots => slots.some(rate => rate > 0));
}

/** For every pack: how many cards of each rarity can drop from it. */
export function poolCounts(data, countCard = () => true) {
    const counts = {};
    data.packs.forEach(p => counts[p.name] = {});
    for (const card of data.cards) {
        if (!countCard(card)) continue;
        for (const name of cardPacks(card, data)) {
            if (name in counts) counts[name][card.rarity] = (counts[name][card.rarity] ?? 0) + 1;
        }
    }
    return counts;
}

/**
 * Ownership + pull odds for one set. A card's chance in a pack is (slot rate of its rarity) / (number of cards of
 * that rarity in THAT pack's pool).
 *  - countCard: which cards exist at all (e.g. hides unreleased cards); also defines the pools
 *  - include:   which cards to report on (the search/mission filter); pools are not affected by it
 */
export function summarize(data, owned, {countCard = () => true, include = () => true} = {}) {
    const pools = poolCounts(data, countCard);
    const packs = new Map(data.packs.map(p => [p.name, {
        name: p.name, rarities: p.rarities ?? {}, hasRates: packHasRates(p), cards: 0, have: 0, slots: new Array(SLOTS).fill(0),
    }]));
    const total = {cards: 0, have: 0};
    const any = {cards: 0, have: 0};

    for (const card of data.cards) {
        if (!countCard(card) || !include(card)) continue;
        const have = owned.has(card.id);
        total.cards++;
        if (have) total.have++;
        if (card.pack === "All") {
            any.cards++;
            if (have) any.have++;
        }
        for (const name of cardPacks(card, data)) {
            const pack = packs.get(name);
            if (!pack) continue; // e.g. "Mission" cards are not in any pack
            pack.cards++;
            if (have) {
                pack.have++;
                continue;
            }
            const rates = pack.rarities[card.rarity];
            const pool = pools[name]?.[card.rarity];
            if (rates && pool) {
                for (let i = 0; i < SLOTS; i++) pack.slots[i] += (rates[i] ?? 0) / pool;
            }
        }
    }
    return {
        total: {...total, missing: total.cards - total.have},
        any: {...any, missing: any.cards - any.have},
        packs: [...packs.values()].map(p => ({
            name: p.name, hasRates: p.hasRates, cards: p.cards, have: p.have, missing: p.cards - p.have,
            chance: chanceFromSlots(p.slots),
        })),
        hasRates: [...packs.values()].some(p => p.hasRates),
    };
}

/** Name of the pack with the clearly best chance of a new card, or null (needs 2+ rated packs and a clear winner). */
export function bestPack(packs) {
    const rated = packs.filter(p => p.hasRates).sort((a, b) => b.chance - a.chance);
    if (rated.length < 2) return null;
    return rated[0].chance > rated[1].chance + 1e-9 && rated[0].missing > 0 ? rated[0].name : null;
}

/* ---------- missions ---------- */

/** Pack points needed to craft a card, or null when it cannot be crafted (promos, unknown cards). */
export function craftCost(card) {
    return card ? CRAFT_COST[card.rarity] ?? null : null;
}

/**
 * Status of one mission requirement ("any of these cards"): held when any print is owned, otherwise the cheapest
 * craft cost among its prints (null = none of them can be crafted).
 */
export function requirementStatus(requirement, owned, cardIndex) {
    let cost = null, cheapest = null;
    for (const id of requirement.ids) {
        if (owned.has(id)) return {held: true, cost: 0, cheapest: null};
        const c = craftCost(cardIndex.get(id));
        if (c !== null && (cost === null || c < cost)) {
            cost = c;
            cheapest = id;
        }
    }
    return {held: false, cost, cheapest};
}

export function missionProgress(mission, owned, cardIndex) {
    const rows = mission.requirements.map(requirement => ({requirement, ...requirementStatus(requirement, owned, cardIndex)}));
    return {
        rows,
        held: rows.filter(r => r.held).length,
        total: rows.length,
        cost: rows.reduce((sum, r) => sum + (r.cost ?? 0), 0),
        uncraftable: rows.filter(r => !r.held && r.cost === null).length,
    };
}
