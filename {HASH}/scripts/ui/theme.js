import {getJSON, setJSON} from "../storage.js";

export function effectiveTheme() {
    const saved = getJSON("theme", null);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme() {
    const theme = effectiveTheme();
    document.documentElement.setAttribute("data-theme", theme);
    const button = document.getElementById("theme-toggle");
    if (button) button.textContent = theme === "dark" ? "\u2600 Light" : "\u263e Dark";
}

export function toggleTheme() {
    setJSON("theme", effectiveTheme() === "dark" ? "light" : "dark");
    applyTheme();
}
