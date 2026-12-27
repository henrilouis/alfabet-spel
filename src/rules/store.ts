// Favourites (with pictures) live in IndexedDB; settings and progress in localStorage.
import type { Favourite } from './types.ts';

const DB_NAME = 'alfabet-spel';
const STORE = 'favorieten';

const failed = (cause: DOMException | null) => new Error('Could not read or save the favourites', { cause });

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(failed(req.error));
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const result = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(result.result);
    t.onerror = () => reject(failed(t.error));
  });
}

export const favourites = {
  all: () => tx<Favourite[]>('readonly', (s) => s.getAll() as IDBRequest<Favourite[]>),
  add: (fav: Omit<Favourite, 'id'>) => tx('readwrite', (s) => s.add(fav)),
  put: (fav: Favourite) => tx('readwrite', (s) => s.put(fav)),
  remove: (id: number) => tx('readwrite', (s) => s.delete(id)),
};

const SETTINGS_KEY = 'alfabet-spel:instellingen';
const PROGRESS_KEY = 'alfabet-spel:voortgang';
const STARS_KEY = 'alfabet-spel:sterren';

// Read something from localStorage. Broken data counts as nothing.
export function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export interface Settings {
  childName: string;
  uppercase: boolean;
  numberRounds: boolean; // also numbers in Spelen
  minus: boolean;
}

export const settings = {
  get(): Settings {
    const defaults = { childName: '', uppercase: true, numberRounds: true, minus: true };
    return { ...defaults, ...load<Partial<Settings>>(SETTINGS_KEY, {}) };
  },
  set(patch: Partial<Settings>) {
    save(SETTINGS_KEY, { ...settings.get(), ...patch });
  },
};

// Progress: per letter / number, how often right and wrong. Used to pick
// the things he finds hard more often.
export const progress = {
  get(): Record<string, { goed: number; fout: number }> {
    return load(PROGRESS_KEY, {});
  },
  record(key: string, correct: boolean) {
    const p = progress.get();
    const e = p[key] ?? { goed: 0, fout: 0 };
    if (correct) e.goed++;
    else e.fout++;
    p[key] = e;
    save(PROGRESS_KEY, p);
  },
  stars(): number {
    return load(STARS_KEY, 0);
  },
  addStar() {
    save(STARS_KEY, progress.stars() + 1);
  },
  reset() {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem(STARS_KEY);
  },
};

// Shrink a photo so it fits comfortably in storage.
export function resizeImage(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
