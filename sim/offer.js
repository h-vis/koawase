// Post-battle reward offers. Combat stays deterministic; this is the only seeded draw.
// Guarantees are rolled once from subAttempt 0. If the three ids match the
// previous offer in any order, only the weighted fill is reseeded.
// OFFER_FILL_RETRIES and SEED_CHARS are the two knobs for that behavior.

import { createRng } from "./rng.js";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const OFFER_FILL_RETRIES = 8;
export const SEED_CHARS = 8;

export function fnv1a32(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function formatSeed(seed) {
  let n = seed >>> 0;
  let out = "";
  for (let i = 0; i < SEED_CHARS; i++) {
    out = CROCKFORD[n % 32] + out;
    n = Math.floor(n / 32);
  }
  const mid = SEED_CHARS / 2;
  return `${out.slice(0, mid)}-${out.slice(mid)}`;
}

export function parseSeed(text) {
  const raw = String(text ?? "").trim();
  if (/^\d+$/.test(raw)) return Number(raw) >>> 0;
  const clean = raw
    .toUpperCase()
    .replace(/-/g, "")
    .replace(/I/g, "1")
    .replace(/L/g, "1")
    .replace(/O/g, "0")
    .replace(/U/g, "V");
  if (clean.length !== SEED_CHARS) return null;
  let n = 0;
  for (const ch of clean) {
    const value = CROCKFORD.indexOf(ch);
    if (value < 0) return null;
    n = n * 32 + value;
  }
  return n >>> 0;
}

export function rollOffer(catalog, input) {
  const attempt = input.attempt ?? 0;
  const waveIndex = input.waveIndex;
  const base = `${input.seed >>> 0}|${waveIndex}|${attempt}`;
  const fixed = createRng(fnv1a32(`${base}|0`));
  const placed = placeGuarantees(catalog, input, fixed);
  let subAttempt = 0;
  let ids = fillWeighted(catalog, input, placed, base, subAttempt);
  while (sameSet(ids, input.previousOffer) && subAttempt < OFFER_FILL_RETRIES) {
    subAttempt += 1;
    ids = fillWeighted(catalog, input, placed, base, subAttempt);
  }
  return { ids, subAttempt, seed: input.seed >>> 0, waveIndex };
}

export function applyOffer(catalog, run, id) {
  if (id.startsWith("pack:")) {
    const inc = id.slice(5);
    const amount = catalog.rewards.pool.pack.amount;
    const cap = catalog.rewards.incenseCap;
    run.stock[inc] = Math.min(cap, (run.stock[inc] || 0) + amount);
    return;
  }
  if (id.startsWith("charm:")) {
    const charm = id.slice(6);
    if (!run.charms.includes(charm)) run.charms.push(charm);
    return;
  }
  if (id.startsWith("tool:")) {
    const tool = id.slice(5);
    if (!run.tools.includes(tool)) run.tools.push(tool);
    if (tool === "tool_mamorizuna") run.ki += catalog.rules.tools.mamorizunaKi;
  }
}

function placeGuarantees(catalog, input, rng) {
  const slots = [null, null, null];
  const missing = missingMeans(catalog, input);
  if (missing.length) slots[0] = `pack:${missing[rng.nextInt(missing.length)]}`;
  if (input.waveIndex === 3) {
    const unseen = catalog.rewards.pool.charm.ids.filter(
      (id) => !input.charms.includes(id) && !(input.seenCharmIds || []).includes(`charm:${id}`),
    );
    if (unseen.length) {
      const pick = `charm:${unseen[rng.nextInt(unseen.length)]}`;
      const hole = slots.findIndex((slot) => slot == null);
      if (hole >= 0) slots[hole] = pick;
    }
  }
  return slots;
}

function missingMeans(catalog, input) {
  const upcoming = new Set();
  for (let w = input.waveIndex; w < catalog.waves.length; w++) {
    for (const spawn of catalog.waves[w]) upcoming.add(spawn.yokai);
  }
  const have = new Set(Object.keys(input.stock).filter((id) => input.stock[id] > 0));
  const candidates = [];
  for (const [yokai, means] of Object.entries(catalog.rewards.guarantee)) {
    if (!upcoming.has(yokai)) continue;
    if (means.some((id) => have.has(id))) continue;
    for (const id of means) {
      if (!candidates.includes(id)) candidates.push(id);
    }
  }
  return candidates;
}

function fillWeighted(catalog, input, placed, base, subAttempt) {
  const rng = createRng(fnv1a32(`${base}|${subAttempt}`));
  const ids = placed.slice();
  for (let i = 0; i < ids.length; i++) {
    if (ids[i]) continue;
    const pool = eligible(catalog, input, ids);
    if (!pool.length) break;
    ids[i] = pickWeighted(rng, pool).id;
  }
  return ids;
}

function eligible(catalog, input, chosen) {
  const cap = catalog.rewards.incenseCap;
  const counts = { pack: 0, charm: 0, tool: 0 };
  for (const id of chosen) {
    if (id) counts[id.split(":")[0]] += 1;
  }
  const maxSame = catalog.rewards.maxSameCategory;
  const pool = [];
  const pack = catalog.rewards.pool.pack;
  for (const id of Object.keys(catalog.incense)) {
    const owned = input.stock[id] || 0;
    if (owned >= cap) continue;
    const item = `pack:${id}`;
    if (chosen.includes(item)) continue;
    if (counts.pack >= maxSame) continue;
    pool.push({ id: item, weight: owned > 0 ? pack.weightOwned : pack.weightNew });
  }
  for (const id of catalog.rewards.pool.charm.ids) {
    if (input.charms.includes(id)) continue;
    const item = `charm:${id}`;
    if (chosen.includes(item)) continue;
    if (counts.charm >= maxSame) continue;
    pool.push({ id: item, weight: catalog.rewards.pool.charm.weight });
  }
  for (const id of catalog.rewards.pool.tool.ids) {
    if (input.tools.includes(id)) continue;
    const item = `tool:${id}`;
    if (chosen.includes(item)) continue;
    if (counts.tool >= maxSame) continue;
    pool.push({ id: item, weight: catalog.rewards.pool.tool.weight });
  }
  return pool;
}

function pickWeighted(rng, pool) {
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng.nextInt(total);
  for (const item of pool) {
    if (roll < item.weight) return item;
    roll -= item.weight;
  }
  return pool[pool.length - 1];
}

function sameSet(ids, previous) {
  if (!previous || previous.length !== ids.length) return false;
  return ids.slice().sort().join("|") === previous.slice().sort().join("|");
}
