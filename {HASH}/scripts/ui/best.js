// "Best to open": which set is worth opening packs for right now.
import {el} from "./dom.js";
import {isPromoSet} from "../series.js";
import {countsCard} from "../prefs.js";
import {summarize, chanceInPacks} from "../stats.js";

const pct = (x) => (x * 100).toFixed(2) + "%";

/** Ranks every set that has pull rates and cards you still miss (promo sets have no pull odds). */
export function rankSets(expansions, dataByName, owned) {
    const rows = [];
    const noRates = [];
    for (const meta of expansions) {
        const data = dataByName.get(meta.name);
        if (!data || isPromoSet(meta)) continue;
        const s = summarize(data, owned, {countCard: countsCard});
        const rated = s.packs.filter(p => p.hasRates);
        if (rated.length === 0) {
            if (s.total.missing > 0) noRates.push(meta.name);
            continue;
        }
        if (s.total.missing === 0) continue; // completed
        const best = Math.max(...rated.map(p => p.chance));
        const winners = rated.filter(p => p.chance >= best - 1e-9);
        rows.push({
            meta, best, missing: s.total.missing, ten: chanceInPacks(best, 10),
            pack: winners.length === rated.length ? (rated.length > 1 ? "Any pack" : rated[0].name) : winners.map(p => p.name).join(" / "),
        });
    }
    rows.sort((a, b) => b.best - a.best);
    return {rows, noRates};
}

export function renderBest(container, {expansions, dataByName, owned, onOpen}) {
    const {rows, noRates} = rankSets(expansions, dataByName, owned);

    const head = el("tr", {}, ["#", "Set", "Best pack", "New card (1 pack)", "New card (10 packs)", "Missing"].map(h => el("th", {scope: "col"}, h)));
    const body = el("tbody", {}, rows.map((r, i) => el("tr", {
        class: `best-row ${i % 2 === 0 ? "even-row" : "odd-row"}`, title: "Open this set", onclick: () => onOpen(r.meta),
    },
        el("td", {}, i + 1),
        el("td", {}, el("button", {type: "button", class: "linklike", onclick: (e) => { e.stopPropagation(); onOpen(r.meta); }}, r.meta.name)),
        el("td", {}, r.pack), el("td", {}, pct(r.best)), el("td", {}, pct(r.ten)), el("td", {}, r.missing))));

    container.replaceChildren(el("div", {class: "best-wrap"},
        el("p", {}, "Sets ranked by the chance that a single pack of the best pack in that set gives you at least one card you don't own yet. Completed sets are hidden."),
        rows.length ? el("table", {class: "best-table"}, el("thead", {}, head), body) : el("p", {}, "Nothing to rank: every set with pull rates is complete."),
        noRates.length ? el("p", {}, "No pull rates available yet (not ranked): " + noRates.join(", ")) : null));
}
