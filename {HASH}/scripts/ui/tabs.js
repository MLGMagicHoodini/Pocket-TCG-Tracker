// The tab bar: Settings, series buttons (A / B / C / Promos), "Best to open", theme toggle, and the set tabs
// of the selected series (each with a small progress bar).
import {el} from "./dom.js";
import {progressBar} from "./progress.js";
import {toggleTheme} from "./theme.js";
import {seriesOf, seriesNames} from "../series.js";
import {countsCard} from "../prefs.js";

export function createTabs(root, expansions, {onSettings, onBest, onSet}) {
    root.textContent = "";
    const setButtons = new Map();    // set name -> button
    const seriesButtons = new Map(); // series name -> button

    const settingsBtn = el("button", {class: "tab", type: "button", onclick: onSettings}, "\u2699 Settings");
    root.append(settingsBtn);

    for (const name of seriesNames(expansions)) {
        const button = el("button", {
            class: "tab serieslink", type: "button", dataset: {series: name}, onclick: () => showSeries(name),
        }, name);
        seriesButtons.set(name, button);
        root.append(button);
    }

    const bestBtn = el("button", {class: "tab", id: "best-tab", type: "button", onclick: onBest}, "\u2605 Best to open");
    root.append(bestBtn, el("button", {class: "tab tab-right", id: "theme-toggle", type: "button", onclick: toggleTheme}));
    root.append(el("div", {class: "series-break"}));

    for (const meta of expansions) {
        const button = el("button", {
            class: "tab expansionlink", type: "button", title: meta.name,
            dataset: {name: meta.name, series: seriesOf(meta)}, onclick: () => onSet(meta),
        }, el("span", {class: "desktop-only"}, meta.name), el("span", {class: "mobile-only"}, meta.id));
        setButtons.set(meta.name, button);
        root.append(button);
    }

    /** Shows only the set tabs of one series. */
    function showSeries(name) {
        for (const button of setButtons.values()) button.hidden = button.dataset.series !== name;
        for (const [seriesName, button] of seriesButtons) button.classList.toggle("selected-series", seriesName === name);
    }

    /** Highlights one tab. kind: "settings" | "best" | "set" (name = set name). */
    function setActive(kind, name) {
        root.querySelectorAll(".selected-tab").forEach(b => {
            b.classList.remove("selected-tab");
            b.removeAttribute("aria-current");
        });
        const target = kind === "settings" ? settingsBtn : kind === "best" ? bestBtn : setButtons.get(name);
        target?.classList.add("selected-tab");
        target?.setAttribute("aria-current", "page");
        if (kind === "set" && target) showSeries(target.dataset.series);
    }

    /** Redraws the progress bar of every set tab whose data is loaded. */
    function updateProgress(owned, dataByName) {
        for (const [name, button] of setButtons) {
            const data = dataByName.get(name);
            if (!data) continue;
            const ids = data.cards.filter(countsCard).map(c => c.id);
            const have = ids.filter(id => owned.has(id)).length;
            button.querySelector(".progress")?.remove();
            button.append(progressBar(have, ids.length));
            button.title = `${name}: ${have} / ${ids.length}`;
        }
    }

    return {showSeries, setActive, updateProgress, firstSeries: () => seriesNames(expansions)};
}
