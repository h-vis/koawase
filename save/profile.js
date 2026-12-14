// Profile stored through a SaveStore adapter. localStorage is not referenced here.
// Nami unlocks only after a win. The source of truth is best.*.clears.

import { createLocalStorageAdapter } from "./local-storage.js";

export const PROFILE_KEY = "koawase.profile.v1";
export const TUTORIAL_SEED = 0x1a0a5e;

const YOKAI_RENAME = {
  azukiarai: "sumishizuku",
  kasaobake: "maihogo",
  yukionna: "shimobai",
  nopperabo: "uroomote",
  shutendoji: "jinou",
};

export function yokaiId(id) {
  return YOKAI_RENAME[id] || id;
}

export function emptyProfile() {
  return {
    version: 2,
    settings: {
      lang: "ja",
      textScale: 1,
      reducedMotion: false,
      damageNumbers: true,
      speed: 1,
      sound: false,
    },
    codex: {
      incense: ["rin_fuse", "bou_okoshi", "oki_watashi"],
      yokai: {},
      charms: ["iri"],
      discoveries: [],
    },
    progress: {
      tutorialDone: false,
      finishedRuns: 0,
      runsStarted: 0,
      tutorialStage: "w1",
      hintsSeen: [],
      difficultyUnlocked: ["usu"],
    },
    best: {
      usu: { clears: 0, minIncense: null, minKoku: null },
      nami: { clears: 0, minIncense: null, minKoku: null },
    },
    seedHistory: [],
  };
}

export function clearsOf(profile) {
  return (profile?.best?.usu?.clears || 0) + (profile?.best?.nami?.clears || 0);
}

export function recomputeUnlock(profile) {
  profile.progress.difficultyUnlocked = clearsOf(profile) >= 1 ? ["usu", "nami"] : ["usu"];
  return profile;
}

export function availableDifficulties(profile) {
  const unlocked = profile?.progress?.difficultyUnlocked || ["usu"];
  return unlocked.includes("nami") ? ["usu", "nami"] : ["usu"];
}

export function migrateDiscovery(id) {
  const parts = String(id).split(":");
  if (parts[0] === "c" && parts.length >= 3) parts[2] = yokaiId(parts[2]);
  else if (parts[0] === "w" && parts.length >= 2) parts[1] = yokaiId(parts[1]);
  else if (parts[0] === "p") parts[1] = yokaiId(parts[1]);
  return parts.join(":");
}

export function migrate(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.version === 2) return raw;
  if (raw.version !== 1) return null;
  const next = structuredClone(raw);
  next.version = 2;
  if (next.codex?.yokai && typeof next.codex.yokai === "object") {
    const mapped = {};
    for (const [id, value] of Object.entries(next.codex.yokai)) mapped[yokaiId(id)] = value;
    next.codex.yokai = mapped;
  }
  if (Array.isArray(next.codex?.discoveries)) {
    const seen = new Set();
    next.codex.discoveries = next.codex.discoveries.map(migrateDiscovery).filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  return next;
}

export function normalizeProfile(raw) {
  const migrated = migrate(raw);
  const blank = emptyProfile();
  if (!migrated || migrated.version !== 2) return blank;
  const settings = { ...blank.settings, ...(migrated.settings || {}) };
  if (settings.lang !== "en") settings.lang = "ja";
  if (![1, 1.25, 1.5].includes(settings.textScale)) settings.textScale = 1;
  settings.speed = settings.speed === 2 ? 2 : 1;
  const progress = { ...blank.progress, ...(migrated.progress || {}) };
  if (!Number.isInteger(progress.runsStarted) || progress.runsStarted < 0) progress.runsStarted = 0;
  if (!Array.isArray(progress.hintsSeen)) progress.hintsSeen = [];
  if (!progress.tutorialStage) progress.tutorialStage = progress.tutorialDone ? "done" : "w1";
  if (!Array.isArray(progress.difficultyUnlocked) || !progress.difficultyUnlocked.includes("usu")) {
    progress.difficultyUnlocked = ["usu"];
  }
  const profile = {
    version: 2,
    settings,
    codex: {
      incense: Array.isArray(migrated.codex?.incense) ? migrated.codex.incense.slice() : blank.codex.incense.slice(),
      yokai: migrated.codex?.yokai && typeof migrated.codex.yokai === "object" ? migrated.codex.yokai : {},
      charms: Array.isArray(migrated.codex?.charms) ? migrated.codex.charms.slice() : ["iri"],
      discoveries: Array.isArray(migrated.codex?.discoveries) ? migrated.codex.discoveries.slice() : [],
    },
    progress,
    best: {
      usu: { ...blank.best.usu, ...(migrated.best?.usu || {}) },
      nami: { ...blank.best.nami, ...(migrated.best?.nami || {}) },
    },
    seedHistory: Array.isArray(migrated.seedHistory) ? migrated.seedHistory.slice(0, 8) : [],
  };
  recomputeUnlock(profile);
  return profile;
}

export function finishRun(profile, record) {
  const before = clearsOf(profile);
  profile.progress.finishedRuns += 1;
  profile.progress.tutorialDone = true;
  const seed = record.seed >>> 0;
  profile.seedHistory = [seed, ...profile.seedHistory.filter((item) => item !== seed)].slice(0, 8);
  if (record.result === "win") {
    const best = profile.best[record.difficulty] || profile.best.usu;
    best.clears += 1;
    if (best.minIncense == null || record.incenseUsed < best.minIncense) best.minIncense = record.incenseUsed;
    if (best.minKoku == null || record.koku < best.minKoku) best.minKoku = record.koku;
    profile.best[record.difficulty] = best;
  }
  recomputeUnlock(profile);
  return { unlockedNami: before < 1 && clearsOf(profile) >= 1 };
}

export function resetTutorial(profile) {
  profile.progress.tutorialDone = false;
  profile.progress.tutorialStage = "w1";
  profile.progress.hintsSeen = [];
  return profile;
}

export function observeStock(profile, stock, charms) {
  for (const [id, count] of Object.entries(stock || {})) {
    if (count > 0 && !profile.codex.incense.includes(id)) profile.codex.incense.push(id);
  }
  for (const id of charms || []) {
    if (!profile.codex.charms.includes(id)) profile.codex.charms.push(id);
  }
}

function remember(profile, id) {
  if (!id || profile.codex.discoveries.includes(id)) return;
  profile.codex.discoveries.push(id);
}

function resistTable(yokaiTable, kind, phased) {
  const spec = yokaiTable[kind];
  if (!spec) return {};
  if (phased && spec.phases && spec.phases[0] && spec.phases[0].resist) return spec.phases[0].resist;
  return spec.resist || {};
}

export function observeBattle(profile, battle, lines, incenseTable, yokaiTable) {
  observeLines(profile, lines);
  const kinds = new Map();
  const lit = new Map();
  const phased = new Set();
  for (const event of battle.events) {
    if (event.type === "spawn") {
      kinds.set(event.uid, event.yokai);
      const prior = profile.codex.yokai[event.yokai] || { seen: true, knownResist: [] };
      prior.seen = true;
      profile.codex.yokai[event.yokai] = prior;
    } else if (event.type === "phase") {
      phased.add(event.uid);
      if (kinds.get(event.uid) === "jinou" || event.yokai === "jinou") {
        remember(profile, "p:jinou");
      }
    } else if (event.type === "light") {
      const slot = lines[event.censer]?.[event.slot];
      if (!slot) continue;
      const seis = [incenseTable[slot.inc].sei];
      if (event.fukusei && !seis.includes(event.fukusei)) seis.push(event.fukusei);
      lit.set(`${event.censer}:${event.slot}`, { seis, inc: slot.inc, charm: slot.charm || null });
      if (event.residue && event.prev) {
        remember(profile, `${event.residue === "jo" ? "j" : "s"}:${event.prev}:${slot.inc}`);
      }
      if (slot.charm === "iri" || slot.charm === "machi") {
        for (const uid of event.present || []) {
          const kind = kinds.get(uid);
          if (kind) remember(profile, `c:${slot.charm}:${kind}:${slot.inc}`);
        }
      }
    } else if (event.type === "return") {
      const slot = lines[event.censer]?.[event.slot];
      if (!slot) continue;
      remember(profile, `r:${slot.inc}`);
      if (slot.charm === "kaeri") {
        for (const uid of event.present || []) {
          const kind = kinds.get(uid);
          if (kind) remember(profile, `c:kaeri:${kind}:${slot.inc}`);
        }
      }
    } else if (event.type === "guard") {
      const slot = lines[event.censer]?.[event.slot];
      if (slot) remember(profile, `g:${slot.inc}`);
    } else if (event.type === "damage") {
      const kind = kinds.get(event.uid);
      const active = lit.get(`${event.censer}:${event.slot}`);
      if (!kind || !active) continue;
      const entry = profile.codex.yokai[kind] || { seen: true, knownResist: [] };
      const resist = resistTable(yokaiTable, kind, phased.has(event.uid));
      for (const sei of active.seis) {
        if (resist[sei] == null) continue;
        if (!entry.knownResist.includes(sei)) entry.knownResist.push(sei);
        if (resist[sei] < 1) remember(profile, `w:${kind}:${sei}`);
      }
      profile.codex.yokai[kind] = entry;
    }
  }
  return profile;
}

export function discoveryLabel(id, translate) {
  const part = id.split(":");
  const incenseName = (inc) => translate(`incense.${inc}.name`);
  const yokaiName = (kind) => translate(`enemy.${kind}.name`);
  const charmName = (charm) => translate(`charm.${charm}.name`);
  const seiName = (sei) => translate(`sei.${sei}`);
  if (part[0] === "c" && part.length === 4) {
    return translate(`discover.charm.${part[1]}`)
      .replace("{charm}", charmName(part[1]))
      .replace("{yokai}", yokaiName(part[2]))
      .replace("{incense}", incenseName(part[3]));
  }
  if (part[0] === "j" && part.length === 3) {
    return translate("discover.jo").replace("{prev}", incenseName(part[1])).replace("{next}", incenseName(part[2]));
  }
  if (part[0] === "s" && part.length === 3) {
    return translate("discover.shoku").replace("{prev}", incenseName(part[1])).replace("{next}", incenseName(part[2]));
  }
  if (part[0] === "g" && part.length === 2) return translate("discover.guard").replace("{incense}", incenseName(part[1]));
  if (part[0] === "r" && part.length === 2) return translate("discover.return").replace("{incense}", incenseName(part[1]));
  if (part[0] === "w" && part.length === 3) {
    return translate("discover.weak").replace("{yokai}", yokaiName(part[1])).replace("{sei}", seiName(part[2]));
  }
  if (id === "p:jinou") return translate("discover.phase");
  return id;
}

function observeLines(profile, lines) {
  for (const row of lines) {
    for (const slot of row) {
      if (!slot) continue;
      if (!profile.codex.incense.includes(slot.inc)) profile.codex.incense.push(slot.inc);
      if (slot.charm && !profile.codex.charms.includes(slot.charm)) profile.codex.charms.push(slot.charm);
    }
  }
}

export async function loadProfile(adapter) {
  try {
    return normalizeProfile(await adapter.get(PROFILE_KEY));
  } catch {
    return emptyProfile();
  }
}

export async function saveProfile(adapter, profile) {
  await adapter.set(PROFILE_KEY, profile);
  return profile;
}

export function browserProfileAdapter() {
  const storage = globalThis.localStorage;
  if (!storage) return null;
  return createLocalStorageAdapter(storage);
}
