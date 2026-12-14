// Tiny DOM helper: el("button", {class: "tab", onclick: fn}, "Label", otherNode)
export function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs ?? {})) {
        if (value === undefined || value === null || value === false) continue;
        if (key === "class") {
            node.className = value;
        } else if (key === "dataset") {
            Object.assign(node.dataset, value);
        } else if (key === "style") {
            if (typeof value === "string") node.style.cssText = value;
            else for (const [prop, v] of Object.entries(value)) {
                if (prop.startsWith("--")) node.style.setProperty(prop, v);
                else node.style[prop] = v;
            }
        } else if (key.startsWith("on") && typeof value === "function") {
            node.addEventListener(key.slice(2), value);
        } else if (key in node && !key.includes("-")) {
            node[key] = value;
        } else {
            node.setAttribute(key, value === true ? "" : value);
        }
    }
    append(node, children);
    return node;
}

function append(node, children) {
    for (const child of children.flat(Infinity)) {
        if (child === null || child === undefined || child === false) continue;
        node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
}

export const $ = (selector, root = document) => root.querySelector(selector);
