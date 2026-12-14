// `storage` is the platform object (window.localStorage in the browser).
// Tests pass a fake with getItem/setItem/removeItem.

export function createLocalStorageAdapter(storage) {
  return {
    async get(key) {
      const raw = storage.getItem(key);
      if (raw == null) return null;
      return JSON.parse(raw);
    },
    async set(key, value) {
      storage.setItem(key, JSON.stringify(value));
    },
    async remove(key) {
      storage.removeItem(key);
    },
  };
}
