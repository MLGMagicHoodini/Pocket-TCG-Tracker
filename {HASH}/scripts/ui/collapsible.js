import {el} from "./dom.js";

// Sections can be folded on phones (the bars are hidden on desktop). The state survives re-renders.
const collapsed = new Set();

/** Appends a fold bar followed by `target` to `parent`. `key` identifies the section. */
export function collapsible(parent, key, label, target) {
    const arrow = el("span", {class: "collapse-arrow"});
    const bar = el("div", {class: "mobile-only col-6 collapseBar", role: "button", tabIndex: 0}, arrow, label);

    const apply = () => {
        const folded = collapsed.has(key);
        target.classList.toggle("collapsed", folded);
        arrow.textContent = folded ? "\u25B8 " : "\u25BE ";
        bar.setAttribute("aria-expanded", String(!folded));
    };
    const toggle = () => {
        if (!collapsed.delete(key)) collapsed.add(key);
        apply();
    };
    bar.addEventListener("click", toggle);
    bar.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
        }
    });
    apply();
    parent.append(bar, target);
}
