// Importer for /u/maxwell1755's collection spreadsheet: one column of TRUE/FALSE per card, with a header row.
export const SHEETS = {
    "genetic-apex": {label: "Genetic Apex", prefix: "A1", cards: 286},
    "promo-a": {label: "Promo A", prefix: "P-A", cards: 24},
};

/**
 * @returns {{owned: string[], notOwned: string[]}}
 * @throws {Error} with a readable message when the pasted text does not fit the chosen sheet
 */
export function parseMaxwellSheet(text, sheetKey) {
    const sheet = SHEETS[sheetKey];
    if (!sheet) throw new Error("Choose an expansion first.");
    const lines = text.split(/\r?\n/);
    while (lines.length && lines[lines.length - 1].trim() === "") lines.pop(); // trailing newline from copy/paste
    if (lines.length !== sheet.cards + 1) {
        throw new Error(`Invalid data detected: expected ${sheet.cards + 1} lines for ${sheet.label}, but got ${lines.length}. ` +
            "Make sure your copied data is from the pack you selected.");
    }
    const owned = [], notOwned = [];
    for (let i = 1; i <= sheet.cards; i++) {
        const id = `${sheet.prefix} ${String(i).padStart(3, "0")}`;
        (lines[i].trim().toUpperCase() === "TRUE" ? owned : notOwned).push(id);
    }
    return {owned, notOwned};
}
