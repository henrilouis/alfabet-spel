// A stand-in for the browser's localStorage. Import this before code that uses it.
const data = new Map();
globalThis.localStorage = /** @type {any} */ ({
  getItem: (k) => data.get(k) ?? null,
  setItem: (k, v) => { data.set(k, String(v)); },
  removeItem: (k) => { data.delete(k); },
  clear: () => data.clear(),
});
