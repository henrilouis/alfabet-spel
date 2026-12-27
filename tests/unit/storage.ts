// A stand-in for the browser's localStorage, for the tests that run without one.
const data = new Map<string, string>();

globalThis.localStorage = {
  get length() {
    return data.size;
  },
  key: (i) => [...data.keys()][i] ?? null,
  getItem: (k) => data.get(k) ?? null,
  setItem: (k, v) => {
    data.set(k, v);
  },
  removeItem: (k) => {
    data.delete(k);
  },
  clear: () => {
    data.clear();
  },
};
