// Mulberry32 with the state kept in uint32 so a saved seed resumes the same stream.
// This module is the only source of randomness in the sim, and only rewards use it.

export function createRng(seed) {
  let a = seed >>> 0;

  function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  function nextInt(n) {
    if (!Number.isInteger(n) || n <= 0 || n > 0x100000000) {
      throw new Error("nextInt expects an integer from 1 to 2^32");
    }
    if (n === 1) return 0;
    // Rejection sampling avoids modulo bias. 2^32 is exactly representable.
    const limit = 0x100000000 - (0x100000000 % n);
    let x = next();
    while (x >= limit) x = next();
    return x % n;
  }

  return {
    next,
    nextInt,
    getState() {
      return a >>> 0;
    },
  };
}
