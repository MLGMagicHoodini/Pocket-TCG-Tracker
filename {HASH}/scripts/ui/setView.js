// The page of one set: filter bar, card checklist (left) and pack summary + missions (right).
// Rendering is synchronous (the data is already loaded), so quick clicks can never leave stale/duplicate content.
import {el} from "./dom.js";
import {collapsible} from "./collapsible.js";
import {packClass, packRowStyle} from "./packStyle.js";
import {renderSummary} from "./summary.js";
import {renderMissions} from "./missions.js";
import {ICON_BASE, RARITY_CHIPS, TYPE_ICON_ALIAS} from "../config.js";
import {prefs, countsCard} from "../prefs.js";
import {makeCardFilter, passesView} from "../filters.js";
import {summarize} from "../stats.js";
import {cardIndex} from "../data.js";
import * as collection from "../collection.js";

function typeIcon(type) {
    const img = el("img", {
        class: "cardbox", src: `${ICON_BASE}${encodeURIComponent(TYPE_ICON_ALIAS[type] ?? type)}.png`,
        alt: type, title: type, loading: "lazy",
    });
    img.addEventListener("error", () => img.style.visibility = "hidden"); // unknown type: hide the broken-image glyph
    return img;
}

/** "⇄" next to cards that are the same card as one in another set: ticking one ticks all of them. */
function linkMark(id) {
    const others = collection.linkedIds(id);
    if (others.length === 0) return null;
    return el("span", {class: "link-mark", title: `Same card as ${others.join(", ")}. Ticking it here ticks it there too.`}, "\u21c4");
}

export function renderSetView(container, {meta, data}) {
    // Search text and mission filter. Kept in memory only: they reset whenever you open a set.
    const state = {text: "", ids: null, idsLabel: "", mission: null};
    const boxes = new Map(); // card id -> checkbox currently in the list

    /* ----- filter bar: search box, rarity chips, hide owned ----- */
    const input = el("input", {
        type: "search", id: "filter", class: "filter-input", autocomplete: "off",
        placeholder: "name, !name or tag:ex", "aria-label": "Filter by name",
    });
    let timer = null;
    input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            state.text = input.value;
            refresh();
        }, 120);
    });

    const chipButtons = new Map();
    const chip = (label, onclick) => el("button", {type: "button", class: "chip", onclick}, label);
    const chips = el("div", {class: "filter-chips"});
    for (const rarity of RARITY_CHIPS) {
        const button = chip(rarity, () => {
            const now = prefs.rarityFilter;
            prefs.rarityFilter = now.includes(rarity) ? now.filter(r => r !== rarity) : now.concat(rarity);
            syncChips();
            renderList();
        });
        chipButtons.set(rarity, button);
        chips.append(button);
    }
    const hideOwnedChip = chip("Hide owned", () => {
        prefs.hideOwned = !prefs.hideOwned;
        syncChips();
        renderList();
    });
    chips.append(hideOwnedChip);

    function syncChips() {
        const selected = prefs.rarityFilter;
        for (const [rarity, button] of chipButtons) button.classList.toggle("chip-on", selected.includes(rarity));
        hideOwnedChip.classList.toggle("chip-on", prefs.hideOwned);
    }

    const banner = el("div", {class: "filter-note", hidden: true});

    const idsInThisSet = new Set(data.cards.map(card => card.id));

    function renderBanner() {
        banner.hidden = state.ids === null;
        if (state.ids === null) return;
        const here = state.ids.filter(id => idsInThisSet.has(id)).length;
        const elsewhere = state.ids.length - here; // missions can ask for cards of other sets
        const label = `\u201c${state.idsLabel}\u201d`;
        const text = state.ids.length === 0
            ? `Nothing missing for ${label}. `
            : `Showing ${here} card(s) of this set for ${label}` + (elsewhere ? ` (${elsewhere} more are in other sets)` : "") + ". ";
        banner.replaceChildren(text, el("button", {type: "button", onclick: () => { state.ids = null; refresh(); }}, "Show all cards"));
    }

    function resetFilters() {
        state.text = "";
        state.ids = null;
        input.value = "";
        prefs.rarityFilter = [];
        prefs.hideOwned = false;
        syncChips();
        refresh();
    }

    /* ----- card list ----- */
    const tbody = el("tbody");
    const resetCell = el("th", {scope: "col", class: "reset-filters", title: "Click to reset all filters", tabIndex: 0, role: "button", "aria-label": "Reset all filters", onclick: resetFilters}, "\u2715");
    resetCell.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            resetFilters();
        }
    });
    const table = el("table", {class: "expansion-table col-6"},
        el("thead", {}, el("tr", {}, resetCell, el("th", {scope: "col"}, "ID"), el("th", {scope: "col"}, ""),
            el("th", {scope: "col"}, "Name"), el("th", {scope: "col"}, "Pack"), el("th", {scope: "col"}, "Rarity"))),
        tbody);

    // One listener for every checkbox
    table.addEventListener("change", (e) => {
        const box = e.target;
        if (box instanceof HTMLInputElement && box.dataset.id) collection.setOwned(box.dataset.id, box.checked);
    });

    function cardRow(card, index) {
        const packs = [].concat(card.pack);
        const box = el("input", {
            type: "checkbox", class: "cardbox", checked: collection.isOwned(card.id), dataset: {id: card.id},
            "aria-label": `Owned: ${card.name} (${card.id})`,
        });
        boxes.set(card.id, box);
        return el("tr", {class: `${packClass(packs[0])} ${index % 2 === 0 ? "even-row" : "odd-row"}`, style: packRowStyle(packs[0])},
            el("td", {class: "cardbox"}, el("label", {class: "owned-label"}, box)),
            el("td", {class: "card-id"}, card.id, linkMark(card.id), "\u00a0"),
            el("td", {class: "cardbox"}, typeIcon(card.type)),
            el("td", {}, card.name),
            el("td", {}, packs.join(" + ")),
            el("td", {}, card.rarity));
    }

    function renderList() {
        const matches = makeCardFilter(state, meta);
        const view = {owned: collection.ownedSet(), hideOwned: prefs.hideOwned, rarities: prefs.rarityFilter};
        const cards = data.cards.filter(card => countsCard(card) && matches(card) && passesView(card, view));
        boxes.clear();
        const rows = cards.map(cardRow);
        if (rows.length === 0) {
            rows.push(el("tr", {}, el("td", {colSpan: 6, class: "empty-list"}, "No cards match the current filters.")));
        }
        tbody.replaceChildren(...rows);
    }

    /* ----- pack summary + missions (right side) ----- */
    const details = el("div", {class: "expansion-details"});

    function renderDetails() {
        const owned = collection.ownedSet();
        const summary = summarize(data, owned, {countCard: countsCard, include: makeCardFilter(state, meta)});
        details.replaceChildren();
        renderSummary(details, {meta, summary});
        renderMissions(details, {
            meta, data, owned, cardIndex, state,
            onFilter(ids, label) {
                state.ids = ids;
                state.idsLabel = label;
                refresh();
            },
        });
    }

    function refresh() {
        renderBanner();
        renderList();
        renderDetails();
    }

    /* ----- assemble ----- */
    const root = el("div", {class: "expansion-body", dataset: {set: meta.id}});
    root.append(el("div", {class: "expansion-filter"}, el("label", {for: "filter"}, "Filter by name: "), input, chips), banner);
    collapsible(root, `${meta.id}:cards`, "Cards", table);
    root.append(details);
    container.replaceChildren(root);

    syncChips();
    refresh();

    return {
        /** Called when ownership changed elsewhere (`changed` = ids) or wholesale (null). */
        onCollectionChanged(changed) {
            if (changed === null) return refresh();
            for (const id of changed) {
                const box = boxes.get(id);
                if (box) box.checked = collection.isOwned(id);
            }
            renderDetails();
        },
        renderDetails,
    };
}
