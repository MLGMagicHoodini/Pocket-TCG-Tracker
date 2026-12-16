// Pure helpers for links.json: a "link group" is a list of card ids that are the SAME card printed in several sets
// (e.g. a Deluxe Pack reprint). The app treats owning one of them as owning all of them.

/** Merges groups that share at least one id (union-find) and drops groups of fewer than 2 ids. */
export function mergeGroups(...lists) {
  const parent = new Map();
  const find = (x) => {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  for (const group of lists.flat()) {
    for (const id of group) if (!parent.has(id)) parent.set(id, id);
    for (const id of group.slice(1)) parent.set(find(id), find(group[0]));
  }
  const merged = new Map();
  for (const id of parent.keys()) {
    const root = find(id);
    if (!merged.has(root)) merged.set(root, []);
    merged.get(root).push(id);
  }
  return [...merged.values()].filter((g) => g.length > 1);
}

/**
 * Groups card ids that share the same image (= the same print). `cards` is [{id, image}].
 * Only ids in `knownIds` are used, so cards the app does not have are ignored.
 */
export function groupsByImage(cards, knownIds) {
  const byImage = new Map();
  for (const { id, image } of cards) {
    if (!image || !knownIds.has(id)) continue;
    if (!byImage.has(image)) byImage.set(image, new Set());
    byImage.get(image).add(id);
  }
  return [...byImage.values()].map((s) => [...s]).filter((g) => g.length > 1);
}

/** Sorts ids inside each group, and the groups, by `order` (Map id -> position in the data files). */
export function sortGroups(groups, order) {
  const pos = (id) => order.get(id) ?? Infinity;
  return groups.map((g) => [...g].sort((a, b) => pos(a) - pos(b))).sort((a, b) => pos(a[0]) - pos(b[0]));
}
