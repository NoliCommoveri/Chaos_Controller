// This phone's own database (IndexedDB), in two boxes: `records`, every record still locked, and `meta`, what
// this phone needs to unlock and sync. Tests use memoryDb. Plan: docs/plan/09-keys-and-phones.md
const NAME = 'chaos', BOXES = ['records', 'meta'];
const done = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function openDb() {
  const req = indexedDB.open(NAME, 1);
  req.onupgradeneeded = () => BOXES.forEach((b) => req.result.createObjectStore(b));
  const db = await done(req);
  const box = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
  const write = (name, fn) => new Promise((ok, no) => {
    const tx = db.transaction(name, 'readwrite');
    [].concat(name).forEach((n) => fn(tx.objectStore(n), n));
    tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error);
  });
  return {
    get: (name, key) => done(box(name).get(key)),
    all: (name) => done(box(name).getAll()),
    put: (name, key, value) => write(name, (s) => s.put(value, key)),
    del: (name, key) => write(name, (s) => s.delete(key)),
    wipe: () => write(BOXES, (s) => s.clear()),
  };
}

export function memoryDb() {
  const boxes = Object.fromEntries(BOXES.map((b) => [b, new Map()]));
  const copy = (v) => (v === undefined ? v : structuredClone(v));
  return {
    get: async (name, key) => copy(boxes[name].get(key)),
    all: async (name) => [...boxes[name].values()].map(copy),
    put: async (name, key, value) => { boxes[name].set(key, copy(value)); },
    del: async (name, key) => { boxes[name].delete(key); },
    wipe: async () => { for (const b of BOXES) boxes[b].clear(); },
  };
}
