// Row colours per pack. packs.css has hand-picked colours for known packs; any pack without one (new sets are
// added automatically by the data sync) gets a stable colour derived from its name via CSS variables.
export function packClass(name) {
    const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return `${slug || "unknown"}-pack`;
}

function hue(name) {
    let h = 0;
    for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return h % 360;
}

/** Inline CSS variables used as the fallback background of even/odd rows (explicit packs.css rules win). */
export function packRowStyle(name) {
    const h = hue(name);
    return {"--pack-even": `hsl(${h} 55% 62%)`, "--pack-odd": `hsl(${h} 60% 74%)`};
}
