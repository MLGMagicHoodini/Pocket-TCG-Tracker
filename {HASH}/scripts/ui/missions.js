// Missions: a list of mission tabs (with progress) and, for the selected one, its required cards and craft cost.
import {el} from "./dom.js";
import {progressBar} from "./progress.js";
import {collapsible} from "./collapsible.js";
import {prefs} from "../prefs.js";
import {missionProgress} from "../stats.js";

/**
 * @param state   shared view state; `state.mission` holds the name of the selected mission
 * @param onFilter(ids, label)  called when the user asks to filter the card list to some cards
 */
export function renderMissions(details, {meta, data, owned, cardIndex, state, onFilter}) {
    const missions = (data.missions ?? []).filter(m =>
        Array.isArray(m.requirements) && (prefs.showHiddenMissions || !m.hidden));
    if (missions.length === 0) return;

    const tabs = el("div", {class: "missiontab col-3"});
    const contents = [];

    function select(name) {
        state.mission = name;
        for (const entry of contents) {
            const active = entry.mission.name === name;
            entry.panel.style.display = active ? "block" : "none";
            entry.tab.classList.toggle("active", active);
        }
    }

    for (const mission of missions) {
        const progress = missionProgress(mission, owned, cardIndex);
        const complete = progress.total > 0 && progress.held === progress.total;

        const tab = el("button", {
            class: "missionlinks" + (complete ? " complete-mission" : ""), type: "button", onclick: () => select(mission.name),
        }, el("span", {class: "mission-name"}, mission.name),
            el("span", {class: "mission-count"}, `${progress.held}/${progress.total}`),
            progressBar(progress.held, progress.total));
        tabs.append(tab);

        const table = el("table", {class: "requirements"},
            el("thead", {}, el("tr", {}, el("th", {colSpan: 2, scope: "col"}, "Required Card"), el("th", {scope: "col"}, "Cost"))));
        const body = el("tbody");
        progress.rows.forEach(({requirement, held, cost}, i) => {
            const costCell = el("td", {class: "requirementCost"}, held ? "0" : cost === null ? "Not Craftable" : String(cost));
            body.append(el("tr", {
                class: `all-pack ${i % 2 === 0 ? "even-row" : "odd-row"} requirement-row`,
                title: "Show only this card in the list",
                onclick: () => onFilter(requirement.ids, requirement.display),
            }, el("td", {}, el("input", {type: "checkbox", checked: held, disabled: true, "aria-label": `${requirement.display}: ${held ? "owned" : "missing"}`})),
                el("td", {}, requirement.display), costCell));
        });
        table.append(body);

        const missingIds = progress.rows.filter(r => !r.held).flatMap(r => r.requirement.ids);
        const allIds = progress.rows.flatMap(r => r.requirement.ids);
        const costText = `Total cost to craft mission: ${progress.cost}` +
            (progress.uncraftable ? ` (+ ${progress.uncraftable} not craftable)` : "");

        const panel = el("div", {class: "missioncontent col-3"},
            el("div", {class: "missioncost"},
                el("button", {type: "button", onclick: () => onFilter(missingIds, mission.name)}, "Show missing requirements"),
                el("button", {type: "button", onclick: () => onFilter(allIds, mission.name)}, "Show all cards"),
                el("p", {class: "mission-total"}, costText),
                el("div", {class: "table-scroll"}, table)));
        panel.style.display = "none";
        contents.push({mission, tab, panel});
    }

    const wrapper = el("div", {class: "missions"}, tabs, contents.map(c => c.panel));
    collapsible(details, `${meta.id}:missions`, "Missions", wrapper);
    if (contents.some(c => c.mission.name === state.mission)) select(state.mission);
}
