// "Pack Summary": owned / missing per pack, plus the chance of a new card (when the set has pull rates).
import {el} from "./dom.js";
import {progressBar} from "./progress.js";
import {packClass} from "./packStyle.js";
import {collapsible} from "./collapsible.js";
import {bestPack, chanceInPacks} from "../stats.js";

const pct = (chance) => (chance * 100).toFixed(2) + "%";

function ownedCell(stats) {
    const cell = el("td", {title: stats.cards > 0 ? `${(stats.have / stats.cards * 100).toFixed(1)}% owned` : ""});
    cell.append(`${stats.have} / ${stats.cards}`, progressBar(stats.have, stats.cards));
    return cell;
}

export function renderSummary(details, {meta, summary}) {
    const rates = summary.hasRates;
    const best = bestPack(summary.packs);

    const head = el("tr", {}, el("th", {scope: "col"}), el("th", {scope: "col"}, "# Owned"), el("th", {scope: "col"}, "# Missing"));
    if (rates) {
        head.append(
            el("th", {scope: "col"}, "% Chance of New Card"),
            el("th", {scope: "col", title: "Assumes every pack has the same odds as the first"}, "% Chance 10-pack"));
    }
    const body = el("tbody");
    const na = () => rates ? [el("td", {}, "N/A"), el("td", {}, "N/A")] : [];

    body.append(el("tr", {class: "even-row all-pack"}, el("td", {}, "Total"), ownedCell(summary.total), el("td", {}, summary.total.missing), na()));
    if (summary.any.cards > 0) {
        body.append(el("tr", {class: "odd-row all-pack"}, el("td", {}, "Any Packs"), ownedCell(summary.any), el("td", {}, summary.any.missing), na()));
    }
    for (const pack of summary.packs) {
        const isBest = pack.name === best;
        const nameCell = el("td", {title: isBest ? "Best pack to open: highest chance of a new card" : ""}, pack.name + (isBest ? " \u2605" : ""));
        const row = el("tr", {class: `even-row ${packClass(pack.name)}${isBest ? " best-pack" : ""}`}, nameCell,
            ownedCell({have: pack.have, cards: pack.cards}), el("td", {}, pack.missing));
        if (rates) {
            row.append(
                el("td", {}, pack.hasRates ? pct(pack.chance) : "\u2013"),
                el("td", {}, pack.hasRates ? pct(chanceInPacks(pack.chance, 10)) : "\u2013"));
        }
        body.append(row);
    }

    const table = el("table", {class: "summary-table col-6"}, el("thead", {}, head), body);
    collapsible(details, `${meta.id}:summary`, "Pack Summary", table);
}
