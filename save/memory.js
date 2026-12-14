export function createMemoryAdapter() {
  const map = new Map();
  return {
    async get(key) {
      if (!map.has(key)) return null;
      return structuredClone(map.get(key));
    },
    async set(key, value) {
      map.set(key, structuredClone(value));
    },
    async remove(key) {
      map.delete(key);
    },
  };
}
