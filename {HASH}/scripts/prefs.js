// User settings. The storage keys are unchanged from earlier versions so saved settings keep working.
// Note: the legacy key "hidden-cards" actually means "show unreleased cards" (true = show).
import { getJSON, setJSON } from "./storage.js";

const bool = (key, fallback) => {
    const v = getJSON(key, fallback);
    return typeof v === "boolean" ? v : fallback;
};

export const prefs = {
    get showUnreleased() { return bool("hidden-cards", true); },
    set showUnreleased(v) { setJSON("hidden-cards", !!v); },

    get showHiddenMissions() { return bool("hidden-missions", false); },
    set showHiddenMissions(v) { setJSON("hidden-missions", !!v); },

    get hideOwned() { return bool("hide-owned", false); },
    set hideOwned(v) { setJSON("hide-owned", !!v); },

    get rarityFilter() {
        const v = getJSON("rarity-filter", []);
        return Array.isArray(v) ? v : [];
    },
    set rarityFilter(v) { setJSON("rarity-filter", v); },
};

/** Whether a card takes part in lists and pull odds (unreleased cards only count if the setting shows them). */
export function countsCard(card) {
    return !(card.unreleased === true && !prefs.showUnreleased);
}
