// Favourites (with pictures) live in IndexedDB; settings and progress in localStorage.
const DB_NAME = 'alfabet-spel';
const STORE = 'favorieten';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const result = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(result?.result ?? result);
    t.onerror = () => reject(t.error);
  });
}

export const favourites = {
  all: () => tx('readonly', (s) => s.getAll()),
  add: (fav) => tx('readwrite', (s) => s.add(fav)),
  put: (fav) => tx('readwrite', (s) => s.put(fav)),
  remove: (id) => tx('readwrite', (s) => s.delete(id)),
};

const SETTINGS_KEY = 'alfabet-spel:instellingen';
const PROGRESS_KEY = 'alfabet-spel:voortgang';

export const settings = {
  get() {
    const defaults = { childName: '', uppercase: true, numberRounds: true, minus: false };
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
    } catch {
      return defaults;
    }
  },
  set(patch) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings.get(), ...patch }));
  },
};

// Progress: per letter / number, how often right and wrong. Used to pick
// the things he finds hard more often.
export const progress = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    } catch {
      return {};
    }
  },
  record(key, correct) {
    const p = progress.get();
    const e = p[key] || { goed: 0, fout: 0 };
    if (correct) e.goed++;
    else e.fout++;
    p[key] = e;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  },
  stars() {
    return Number(localStorage.getItem('alfabet-spel:sterren') || 0);
  },
  addStar() {
    localStorage.setItem('alfabet-spel:sterren', String(progress.stars() + 1));
  },
  reset() {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem('alfabet-spel:sterren');
  },
};

// Shrink a photo so it fits comfortably in storage.
export function resizeImage(file, max = 480) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
