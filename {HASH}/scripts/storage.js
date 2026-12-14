// Thin wrapper around localStorage. Every access is guarded, because browsers can throw (private mode,
// storage disabled, quota exceeded). When saving fails the value is kept in memory for this session.
const memory = new Map();
let failureReported = false;
const failureListeners = new Set();

function backend() {
    try {
        return globalThis.localStorage ?? null;
    } catch (err) {
        return null;
    }
}

/** Calls `fn` once if a value could not be written to persistent storage. */
export function onStorageFailure(fn) {
    failureListeners.add(fn);
    if (failureReported) fn();
}

function reportFailure() {
    if (failureReported) return;
    failureReported = true;
    failureListeners.forEach(fn => fn());
}

export function getRaw(key) {
    if (memory.has(key)) return memory.get(key); // only holds values that could not be persisted
    const ls = backend();
    if (!ls) return null;
    try {
        return ls.getItem(key);
    } catch (err) {
        return null;
    }
}

/** @returns {boolean} true when the value was persisted */
export function setRaw(key, value) {
    const text = String(value);
    const ls = backend();
    if (ls) {
        try {
            ls.setItem(key, text);
            memory.delete(key);
            return true;
        } catch (err) {
            console.warn("Unable to save", key, err);
        }
    }
    memory.set(key, text);
    reportFailure();
    return false;
}

export function removeRaw(key) {
    memory.delete(key);
    try {
        backend()?.removeItem(key);
    } catch (err) { /* nothing to do */
    }
}

export function getJSON(key, fallback) {
    const raw = getRaw(key);
    if (raw === null) return fallback;
    try {
        return JSON.parse(raw);
    } catch (err) {
        return fallback;
    }
}

export function setJSON(key, value) {
    return setRaw(key, JSON.stringify(value));
}
