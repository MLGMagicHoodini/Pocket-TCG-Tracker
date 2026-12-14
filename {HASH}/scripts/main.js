// Entry point: loads the data, builds the tab bar and shows the right page.
import {el} from "./ui/dom.js";
import {applyTheme} from "./ui/theme.js";
import {createTabs} from "./ui/tabs.js";
import {renderSetView} from "./ui/setView.js";
import {renderBest} from "./ui/best.js";
import {buildSettings} from "./ui/settings.js";
import * as collection from "./collection.js";
import {readSyncHash} from "./sync.js";
import {seriesNames} from "./series.js";
import {getRaw, setRaw, onStorageFailure} from "./storage.js";
import {cardIndex, loadAllSets, loadExpansions, loadLinks, loadSet} from "./data.js";

const tabsRoot = document.getElementById("expansion-buttons");
const body = document.getElementById("expansion-bodies");

let tabs = null;
let expansions = [];
let dataByName = new Map(); // set name -> data, filled once every set has loaded
let preload = Promise.resolve();
let preloaded = false;
let view = null;            // the open set page, if any
let token = 0;              // bumped on every navigation so slow loads can't overwrite a newer page

const message = (text, kind = "info") => body.replaceChildren(el("p", {class: `msg msg-${kind}`}, text));

async function showSet(meta) {
    const mine = ++token;
    view = null;
    tabs.setActive("set", meta.name);
    setRaw("last-expansion", meta.name);
    let data;
    try {
        data = await loadSet(meta);
    } catch (err) {
        console.error(err);
        if (mine === token) message(`Unable to load ${meta.name}. Check your connection and try again.`, "error");
        return;
    }
    if (mine !== token) return;
    view = renderSetView(body, {meta, data});
    // Missions can reference cards of other sets: once everything has loaded, redraw so they get priced
    if (!preloaded) preload.then(() => mine === token && view?.renderDetails());
}

async function showBest() {
    const mine = ++token;
    view = null;
    tabs.setActive("best");
    message("Loading...", "plain");
    await preload;
    if (mine !== token) return;
    renderBest(body, {expansions, dataByName, owned: collection.ownedSet(), onOpen: showSet});
}

async function showSettings() {
    const mine = ++token;
    view = null;
    tabs.setActive("settings");
    try {
        const page = await buildSettings({getCardIndex: async () => (await preload, cardIndex)});
        if (mine === token) body.replaceChildren(page);
    } catch (err) {
        console.error(err);
        if (mine === token) message("Unable to load the settings page. Check your connection and try again.", "error");
    }
}

/** A page opened from a sync link offers to import it (never silently). */
function handleSyncHash() {
    if (!location.hash.startsWith("#sync=")) return;
    const ids = readSyncHash(location.hash);
    history.replaceState(null, "", location.pathname + location.search);
    if (ids === null) return;
    if (confirm(`Import ${ids.length} cards from this sync link?\n\nThis REPLACES the ${collection.count()} cards currently saved in this browser.`)) {
        collection.replaceAll(ids);
    }
}

async function boot() {
    applyTheme();
    onStorageFailure(() => document.body.prepend(el("div", {class: "warn-banner", role: "alert"},
        "Your browser is blocking storage, so your progress can't be saved. It will be lost when you close or reload this page. " +
        "Use Settings \u2192 Transfer to save a file.")));
    collection.init();

    try {
        const [links, list] = await Promise.all([loadLinks(), loadExpansions()]);
        collection.setLinks(links);
        expansions = list;
    } catch (err) {
        console.error(err);
        return message("Unable to load the card data. Check your connection and reload the page.", "error");
    }
    handleSyncHash();

    tabs = createTabs(tabsRoot, expansions, {onSettings: showSettings, onBest: showBest, onSet: showSet});
    applyTheme(); // the theme button exists now

    collection.onChange((changed) => {
        tabs.updateProgress(collection.ownedSet(), dataByName);
        view?.onCollectionChanged(changed);
    });
    // Another tab changed the collection: pick it up
    window.addEventListener("storage", (e) => {
        if (e.key === "cards" || e.key === null) collection.reloadFromStorage();
    });

    preload = loadAllSets(expansions).then((loaded) => {
        dataByName = loaded;
        preloaded = true;
        tabs.updateProgress(collection.ownedSet(), dataByName);
    });

    const last = expansions.find(e => e.name === getRaw("last-expansion"));
    if (last) {
        showSet(last);
    } else {
        // First visit: show the welcome/help page with the newest series selected
        const names = seriesNames(expansions);
        tabs.showSeries(names.filter(n => n !== "Promos").pop() ?? names[0]);
        showSettings();
    }
}

boot();
