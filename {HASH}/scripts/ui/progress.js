import {el} from "./dom.js";

/** A thin progress bar. Turns green when `have` reaches `total`. */
export function progressBar(have, total) {
    const fill = el("div", {class: total > 0 && have >= total ? "complete" : ""});
    fill.style.width = (total > 0 ? Math.min(100, have / total * 100) : 0) + "%";
    return el("div", {
        class: "progress", role: "progressbar",
        "aria-valuemin": 0, "aria-valuemax": total, "aria-valuenow": have,
    }, fill);
}
