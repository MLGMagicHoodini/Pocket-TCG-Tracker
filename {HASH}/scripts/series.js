// Grouping of sets into series (A / B / C / Promos) for the tab bar.
export function isPromoSet(meta) {
    return /^(P-|SP)/i.test(meta.id);
}

export function seriesOf(meta) {
    if (isPromoSet(meta)) return "Promos";
    const m = /^([A-Z])/i.exec(meta.id);
    return m ? `${m[1].toUpperCase()} Series` : "Other";
}

/** Series names in tab order: A, B, C ..., with Promos last. */
export function seriesNames(expansions) {
    return [...new Set(expansions.map(seriesOf))]
        .sort((a, b) => (a === "Promos") - (b === "Promos") || a.localeCompare(b));
}
