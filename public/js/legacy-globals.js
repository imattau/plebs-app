/**
 * Temporary compatibility bridge for classic callers.
 *
 * `index.html` still uses inline `onclick="..."` handlers and `peertube.js`
 * still reads app globals by name. ES modules do not create globals, so the
 * entry point publishes the shrinking allowlist here until those callers move
 * to module imports or `data-action` delegation.
 *
 * Do not import this from feature modules: only `app.js` should call it.
 */

/** Assign plain bindings and live accessors onto the global object. */
export function exposeLegacyGlobals(surface = {}, live = {}) {
    for (const [name, value] of Object.entries(surface)) {
        globalThis[name] = value;
    }
    for (const [name, accessors] of Object.entries(live)) {
        Object.defineProperty(globalThis, name, {
            configurable: true,
            enumerable: true,
            get: accessors.get,
            set: accessors.set,
        });
    }
}
