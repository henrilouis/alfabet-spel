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
