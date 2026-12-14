// The Settings page: intro text plus Import / Transfer / Display / Issues / Attribution panels.
// The markup lives in pages/settings.html; this file only wires it up.
import {$, el} from "./dom.js";
import {BASE} from "../config.js";
import {prefs} from "../prefs.js";
import * as collection from "../collection.js";
import {buildSyncUrl} from "../sync.js";
import {parseMaxwellSheet, SHEETS} from "../maxwell.js";

let template = null;

async function loadTemplate() {
    template ??= fetch(`${BASE}/pages/settings.html`).then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status} while fetching the settings page`);
        return response.text();
    });
    try {
        return await template;
    } catch (err) {
        template = null; // allow a retry
        throw err;
    }
}

/**
 * Builds the settings page (not attached to the document).
 * @param getCardIndex async function returning Map(card id -> card) for every set
 */
export async function buildSettings({getCardIndex}) {
    const root = el("div");
    root.innerHTML = await loadTemplate(); // our own static template

    const errorBox = $("#error", root);
    const infoBox = $("#info", root);
    const say = (text, kind = "info") => {
        errorBox.textContent = kind === "error" ? text : "";
        infoBox.textContent = kind === "info" ? text : "";
    };

    /* ----- panels ----- */
    const panels = [...root.querySelectorAll(".setting-body")];
    const buttons = [...root.querySelectorAll(".settinglink")];
    const showPanel = (id) => {
        panels.forEach(panel => panel.hidden = panel.id !== id);
        buttons.forEach(button => button.classList.toggle("selected-tab", button.dataset.panel === id));
        say("");
    };
    buttons.forEach(button => button.addEventListener("click", () => showPanel(button.dataset.panel)));
    showPanel("Display");

    /* ----- display ----- */
    const hiddenMissions = $("#hidden-missions", root);
    hiddenMissions.checked = prefs.showHiddenMissions;
    hiddenMissions.addEventListener("change", () => prefs.showHiddenMissions = hiddenMissions.checked);
    const unreleased = $("#hidden-cards", root);
    unreleased.checked = prefs.showUnreleased;
    unreleased.addEventListener("change", () => prefs.showUnreleased = unreleased.checked);

    /* ----- transfer: save file ----- */
    $('[data-action="export"]', root).addEventListener("click", () => {
        const url = URL.createObjectURL(new Blob([collection.serialize()], {type: "text/plain"}));
        const link = el("a", {href: url, download: "pocket-tracker.sav"});
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        say("Saved data to file.");
    });

    const fileInput = $("#file-input", root);
    fileInput.addEventListener("change", async () => {
        const file = fileInput.files[0];
        if (!file) return say("No save file selected", "error");
        try {
            const ids = collection.parseSaveText(await file.text());
            if (!confirm(`Load ${ids.length} cards from this file?\n\nThis REPLACES the ${collection.count()} cards currently saved in this browser.`)) {
                return say("Import cancelled.", "error");
            }
            collection.replaceAll(ids);
            say(`Loaded ${collection.count()} cards successfully.`);
        } catch (err) {
            say(err.message, "error");
        } finally {
            fileInput.value = ""; // so choosing the same file again fires another change event
        }
    });

    /* ----- transfer: sync link ----- */
    const syncOutput = $("#sync-link", root);
    $('[data-action="copy-sync"]', root).addEventListener("click", async () => {
        const link = buildSyncUrl([...collection.ownedSet()]);
        syncOutput.value = link;
        try {
            await navigator.clipboard.writeText(link);
            say(`Sync link copied (${collection.count()} cards). Open it on your other device.`);
        } catch (err) {
            syncOutput.select(); // clipboard blocked: let the user copy it by hand
            say("Could not copy automatically. The link is selected below: copy it manually.", "error");
        }
    });

    /* ----- import: maxwell's spreadsheet ----- */
    $("#maxwell-form", root).addEventListener("submit", async (event) => {
        event.preventDefault();
        const key = $("#maxwell-expansion", root).value;
        try {
            const {owned, notOwned} = parseMaxwellSheet($("#maxwell-data", root).value, key);
            const index = await getCardIndex();
            const add = owned.filter(id => index.has(id));
            const remove = notOwned.filter(id => index.has(id));
            const skipped = owned.length + notOwned.length - add.length - remove.length;
            collection.applyMany(add, remove);
            say(`Imported ${SHEETS[key].label} data successfully: ${add.length} owned, ${remove.length} not owned` +
                (skipped ? ` (${skipped} cards not in the tracker's data were skipped).` : "."));
        } catch (err) {
            say(err.message, "error");
        }
    });

    return root;
}
