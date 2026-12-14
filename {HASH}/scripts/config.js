// Constants shared by the whole app. "{HASH}" is replaced with the build id by scripts/build.mjs
// (it names the cache-busting folder the site is served from).
export const BASE = "{HASH}";
export const ICON_BASE = `${BASE}/images/icons/`;

/** Every rarity symbol used in the card data, in display order ("-" = promo / no rarity). */
export const RARITIES = ["♢", "♢♢", "♢♢♢", "♢♢♢♢", "☆", "☆☆", "☆☆☆", "♛", "☼", "☼☼", "-"];

/** Buttons shown in the rarity filter bar ("EX" matches the EX tag, not a rarity). */
export const RARITY_CHIPS = ["♢", "♢♢", "♢♢♢", "♢♢♢♢", "☆", "☆☆", "☆☆☆", "☼", "☼☼", "♛", "EX"];

/** Pack points needed to craft a card of each rarity. Promo ("-") cards cannot be crafted. */
export const CRAFT_COST = {
    "♢": 35,
    "♢♢": 70,
    "♢♢♢": 150,
    "♢♢♢♢": 500,
    "☆": 400,
    "☆☆": 1250,
    "☆☆☆": 1500,
    "♛": 2500,
    "☼": 1000,
    "☼☼": 1350,
};

/**
 * Card "types" in the data that have no icon file of their own, mapped to the icon to use instead.
 * (Add images/icons/Stadium.png and drop the Stadium entry to give stadiums their own icon.)
 */
export const TYPE_ICON_ALIAS = {
    Normal: "Colorless",
    Tool: "Pokémon Tool",
    Stadium: "Item",
};
