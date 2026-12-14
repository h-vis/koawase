import rules from "./data/rules.json" with { type: "json" };
import incense from "./data/incense.json" with { type: "json" };
import residue from "./data/residue.json" with { type: "json" };
import charms from "./data/charms.json" with { type: "json" };
import yokai from "./data/yokai.json" with { type: "json" };
import rewards from "./data/rewards.json" with { type: "json" };
import waves from "./data/waves.json" with { type: "json" };
import { loadCatalogFromJson, runWave } from "./sim/m0.js";
import { applyOffer, formatSeed, parseSeed, rollOffer } from "./sim/offer.js";
import { scriptedOffer, tutorialStep } from "./ui/guide.js";
import { advancePlayback, slowIntervals, walkActor } from "./render/playback.js";
import { discoveryLabel } from "./save/profile.js";
import {
  availableDifficulties,
  browserProfileAdapter,
  emptyProfile,
  finishRun,
  loadProfile,
  normalizeProfile,
  observeBattle,
  observeStock,
  resetTutorial,
  saveProfile,
  TUTORIAL_SEED,
} from "./save/profile.js";
import { createMemoryAdapter } from "./save/memory.js";
import { getLanguage, setLanguage, t } from "./i18n/index.js";
import { createAudioBus } from "./audio/hooks.js";
import { createRenderer } from "./render/draw.js";
import { mountHud } from "./ui/hud.js";

const SEI_COLOR = {
  rin: "rgba(62, 106, 138, 0.9)",
  bou: "rgba(92, 90, 84, 0.9)",
  oki: "rgba(162, 73, 47, 0.9)",
  tai: "rgba(110, 90, 62, 0.9)",
  kou: "rgba(120, 116, 108, 0.95)",
};
const YOKAI_COLOR = {
  sumishizuku: "#2F4A6B",
  maihogo: "#4A4743",
  shimobai: "#7C93AD",
  uroomote: "#F7F4EC",
  jinou: "#1E1C1A",
};

const catalog = loadCatalogFromJson({ rules, incense, residue, charms, yokai, rewards, waves });
const audio = createAudioBus();
const incenseIds = Object.keys(incense);
const yokaiIds = Object.keys(yokai);

let profile = emptyProfile();
let profileAdapter = null;
let hud;
let renderer;

function freshSeed() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

function blankSlots() {
  return [Array(4).fill(null), Array(4).fill(null)];
}

function emptyGuide() {
  return { skipT5: false, t6until: 0, t12until: 0, yukiAt: null, dismissedT13: false };
}

const state = {
  mode: "title",
  overlay: null,
  codexTab: "incense",
  overlayStamp: 0,
  seedDraft: "",
  difficulty: "usu",
  nextDifficulty: "usu",
  runDifficulty: "usu",
  wave: 1,
  seed: 0,
  tutorial: false,
  guide: emptyGuide(),
  guideId: null,
  ki: catalog.difficulty.usu.ki,
  slots: blankSlots(),
  undo: [],
  selectedCenser: 0,
  selectedSlot: null,
  selectedInc: "rin_fuse",
  armedCharm: null,
  charms: rewards.start.charms.slice(),
  tools: rewards.start.tools.slice(),
  stock: { ...rewards.start.incense },
  seenCharmIds: [],
  previousOffer: null,
  offer: null,
  picked: null,
  battle: null,
  runResult: null,
  paused: false,
  pausedByOverlay: false,
  speed: 1,
  playT: 0,
  playTick: 0,
  playAcc: 0,
  focusClamp: false,
  justUnlockedNami: false,
  notice: "",
  sticks: 0,
  kokuSum: 0,
  damageByInc: {},
  tookMachi: false,
  tookKaeri: false,
  bestNew: false,
  savedFinish: false,
  summaryDue: 0,
  copied: false,
};

function namiOpen() {
  return availableDifficulties(profile).includes("nami");
}

function widen() {
  return state.tools.includes("tool_hiroguchi") ? catalog.rules.tools.hiroguchiHalfAdd : 0;
}

function used(id) {
  let n = 0;
  for (const row of state.slots) for (const slot of row) if (slot && slot.inc === id) n += 1;
  return n;
}

function linkOf(prev, next) {
  if (!prev || !next) return null;
  const a = incense[prev.inc].sei;
  const b = incense[next.inc].sei;
  if (residue.jo.some((pair) => pair[0] === a && pair[1] === b)) return "jo";
  if (residue.shoku.some((pair) => pair[0] === a && pair[1] === b)) return "shoku";
  return null;
}

function links() {
  return state.slots.map((row) => [0, 1, 2].map((i) => linkOf(row[i], row[i + 1])));
}

function lines() {
  return state.slots.map((row) => row.map((slot) => (slot ? { inc: slot.inc, charm: slot.charm } : null)));
}

function placedCount() {
  return state.slots.flat().filter(Boolean).length;
}

function hasCharm(id) {
  return state.slots.some((row) => row.some((slot) => slot && (id ? slot.charm === id : slot.charm)));
}

function remember() {
  state.undo.push(structuredClone(state.slots));
  if (state.undo.length > 40) state.undo.shift();
}

function comingText() {
  const counts = new Map();
  for (const spawn of catalog.waves[state.wave - 1] || []) {
    counts.set(spawn.yokai, (counts.get(spawn.yokai) || 0) + 1);
  }
  return [...counts].map(([id, n]) => `${t(`enemy.${id}.name`)}×${n}`).join("  ");
}

function timelineMarks() {
  const spawns = catalog.waves[state.wave - 1] || [];
  const maxTick = Math.max(1, ...spawns.map((spawn) => spawn.tick));
  return spawns.map((spawn) => ({
    yokai: spawn.yokai,
    name: t(`enemy.${spawn.yokai}.name`),
    left: (spawn.tick / maxTick) * 100,
    seen: !!profile.codex.yokai[spawn.yokai]?.seen,
  }));
}

function playback() {
  if (!state.battle) return { actors: [], censers: emptyCensers(), ki: state.ki };
  return playbackAt(state.battle, lines(), state.playT, state.ki);
}

function seekPlay(t) {
  state.playT = t;
  state.playTick = Math.round(t * 10);
  state.playAcc = 0;
}

function syncGuide(now) {
  if (state.tutorial) {
    if (state.wave === 2 && state.mode === "prep" && (links().some((row) => row.includes("jo")) || state.guide.skipT5) && !state.guide.t6until) {
      state.guide.t6until = now + 2000;
    }
    if (state.wave === 4 && state.mode === "prep" && !state.guide.t12until) state.guide.t12until = now + 2000;
    if (state.wave === 3 && (state.mode === "burn" || state.mode === "replay") && state.guide.yukiAt == null && yukiInBand()) {
      state.guide.yukiAt = state.playT;
    }
  }
  if (!state.tutorial && !(state.mode === "result" && state.justUnlockedNami)) {
    state.guideId = null;
    return;
  }
  const light = state.battle?.events.find((event) => event.type === "light");
  state.guideId = tutorialStep({
    tutorial: state.tutorial,
    wave: state.wave,
    mode: state.mode,
    placed: placedCount(),
    firstLight: light ? light.t : null,
    playT: state.playT,
    jo: links().some((row) => row.includes("jo")),
    skipT5: state.guide.skipT5,
    now,
    t6until: state.guide.t6until,
    charmOn: hasCharm(),
    tookMachi: state.tookMachi,
    tookKaeri: state.tookKaeri,
    machiOn: hasCharm("machi"),
    kaeriOn: hasCharm("kaeri"),
    yukiAt: state.guide.yukiAt,
    t12until: state.guide.t12until,
    dismissedT13: state.guide.dismissedT13,
    justUnlockedNami: state.justUnlockedNami,
  });
}

function yukiInBand() {
  const view = playback();
  return view.actors.some((actor) => {
    if (actor.kind !== "shimobai") return false;
    return view.censers.some((censer) => censer.band && Math.abs(actor.y - censer.y) <= censer.band.half);
  });
}

function knownIds() {
  const set = new Set();
  for (const [id, count] of Object.entries(state.stock)) if (count > 0) set.add(`pack:${id}`);
  for (const id of state.charms) set.add(`charm:${id}`);
  for (const id of state.tools) set.add(`tool:${id}`);
  return set;
}

function codexPage() {
  if (state.codexTab === "incense") {
    return {
      rows: incenseIds.map((id) => {
        const known = profile.codex.incense.includes(id);
        return { known, text: known ? `${t(`incense.${id}.name`)} — ${t(`incense.${id}.desc`)}` : t("codex.unknown") };
      }),
    };
  }
  if (state.codexTab === "yokai") {
    return {
      rows: yokaiIds.map((id) => {
        const entry = profile.codex.yokai[id];
        if (!entry?.seen) return { known: false, text: t("codex.unknown") };
        const resists = Object.keys(yokai[id].resist || {}).map((sei) =>
          entry.knownResist?.includes(sei) ? `${t(`sei.${sei}`)} ×${yokai[id].resist[sei]}` : `${t(`sei.${sei}`)} ·`,
        );
        return { known: true, text: `${t(`enemy.${id}.name`)} — ${t(`enemy.${id}.blurb`)}  ${resists.join("  ")}` };
      }),
    };
  }
  if (state.codexTab === "charm") {
    return {
      rows: Object.keys(charms).map((id) => {
        const known = profile.codex.charms.includes(id);
        return { known, text: known ? `${t(`charm.${id}.name`)} — ${t(`charm.${id}.desc`)}` : t("codex.unknown") };
      }),
    };
  }
  if (state.codexTab === "residue") {
    const jo = residue.jo.map((pair) => `${t(`sei.${pair[0]}`)}→${t(`sei.${pair[1]}`)}`).join("  ");
    const shoku = residue.shoku.map((pair) => `${t(`sei.${pair[0]}`)}→${t(`sei.${pair[1]}`)}`).join("  ");
    return {
      rows: [
        { known: true, text: `${t("residue.joTitle")}  ${jo}` },
        { known: true, text: `${t("residue.shokuTitle")}  ${shoku}` },
        { known: true, text: t("proto.shokuMean") },
      ],
    };
  }
  return {
    rows: profile.codex.discoveries.map((id) => ({ known: true, text: discoveryLabel(id, t) })),
  };
}

function topIncense() {
  let best = "";
  let bestDmg = 0;
  for (const [id, dmg] of Object.entries(state.damageByInc)) {
    if (dmg > bestDmg) {
      best = id;
      bestDmg = dmg;
    }
  }
  return best ? t(`incense.${best}.name`) : "";
}

function snapshot() {
  syncGuide(performance.now());
  const view = state.mode === "title" ? { ki: state.ki, censers: emptyCensers(), actors: [] } : playback();
  const burning = burningSlot();
  return {
    mode: state.mode,
    overlay: state.overlay,
    codexTab: state.codexTab,
    overlayStamp: state.overlayStamp,
    seedDraft: state.seedDraft,
    settings: profile.settings,
    codexPage: state.overlay === "codex" ? codexPage() : null,
    wave: state.wave,
    difficulty: state.mode === "title" ? state.nextDifficulty : state.difficulty,
    nextDifficulty: state.nextDifficulty,
    namiUnlocked: namiOpen(),
    showDifficulty: state.mode === "title" || profile.progress.tutorialDone,
    slots: state.slots,
    links: links(),
    selectedCenser: state.selectedCenser,
    selectedSlot: state.selectedSlot,
    selectedInc: state.selectedInc,
    armedCharm: state.armedCharm,
    charms: state.charms,
    tools: state.tools,
    stock: state.stock,
    used: Object.fromEntries(incenseIds.map((id) => [id, used(id)])),
    paused: state.paused,
    speed: state.speed,
    notice: state.copied ? t("proto.copied") : state.notice,
    coming: comingText(),
    timeline: timelineMarks(),
    clock: state.battle ? state.playT.toFixed(1) : "",
    playT: state.playT,
    kiShown: state.mode === "prep" || state.mode === "reward" || state.mode === "result" || state.mode === "title" ? state.ki : view.ki,
    battle: state.battle,
    offer: state.offer,
    picked: state.picked,
    known: knownIds(),
    runResult: state.runResult,
    seedLabel: formatSeed(state.seed),
    sticks: state.sticks,
    kokuSum: Math.round(state.kokuSum * 10) / 10,
    topIncense: topIncense(),
    bestNew: state.bestNew,
    canUndo: state.undo.length > 0,
    guideId: state.guideId,
    guideSlot: burning,
    slotLive: slotLive(view),
    replayNotes: replayNotes(),
    summaryNext: state.wave < 4 && state.battle && state.battle.ki > 0 ? "reward" : "result",
    choose: (index) => {
      state.picked = state.offer.ids[index];
      hud.update(snapshot());
    },
    confirm: () => confirmOffer(),
    chooseDifficulty: (id) => {
      if (id === "nami" && !namiOpen()) return;
      state.nextDifficulty = id;
      hud.update(snapshot());
    },
    openTab: (tab) => {
      state.codexTab = tab;
      state.overlayStamp += 1;
      hud.update(snapshot());
    },
    closeOverlay: () => closeOverlay(),
    setLang: (lang) => {
      profile.settings.lang = lang;
      setLanguage(lang);
      applyChrome();
      state.overlayStamp += 1;
      void persist();
      hud.update(snapshot());
    },
    setText: (scale) => {
      profile.settings.textScale = scale;
      applyChrome();
      state.overlayStamp += 1;
      void persist();
      hud.update(snapshot());
    },
    setFlag: (key, on) => {
      profile.settings[key] = on;
      applyChrome();
      state.overlayStamp += 1;
      void persist();
      hud.update(snapshot());
    },
    setSpeed: (speed) => {
      profile.settings.speed = speed;
      state.overlayStamp += 1;
      void persist();
      hud.update(snapshot());
    },
    setSeedDraft: (value) => {
      state.seedDraft = value;
    },
    startSeed: () => startFromSeed(),
    exportSave: () => exportSave(),
    importFile: (file) => importSave(file),
    resetGuide: () => {
      resetTutorial(profile);
      state.overlayStamp += 1;
      void persist();
      hud.update(snapshot());
    },
  };
}

function frameView() {
  const view = state.mode === "title" || !state.battle ? { actors: [], censers: emptyCensers() } : playback();
  return {
    actors: view.actors,
    censers: view.censers.map((censer) => ({
      ...censer,
      band: censer.band ? { ...censer.band, label: t(`incense.${censer.band.inc}.name`) } : null,
    })),
    reduced: document.documentElement.dataset.motion === "reduced",
    altarFlash: !!view.altarFlash,
    kiDrop: view.kiDrop || "",
    phaseNote: view.phaseNote ? t("anno.phase") : "",
    entranceLabel: t("proto.entrance"),
    altarLabel: t("proto.altar"),
  };
}

function startRun({ tutorial, seed, difficulty }) {
  const diff = difficulty === "nami" && namiOpen() ? "nami" : "usu";
  Object.assign(state, {
    mode: "prep",
    overlay: null,
    tutorial,
    guide: emptyGuide(),
    guideId: null,
    wave: 1,
    seed,
    difficulty: tutorial ? "usu" : diff,
    runDifficulty: tutorial ? "usu" : diff,
    ki: catalog.difficulty[tutorial ? "usu" : diff].ki,
    slots: blankSlots(),
    undo: [],
    selectedCenser: 0,
    selectedSlot: null,
    selectedInc: "rin_fuse",
    armedCharm: null,
    charms: rewards.start.charms.slice(),
    tools: rewards.start.tools.slice(),
    stock: { ...rewards.start.incense },
    seenCharmIds: [],
    previousOffer: null,
    offer: null,
    picked: null,
    battle: null,
    runResult: null,
    paused: false,
    speed: profile.settings.speed,
    playT: 0,
    playTick: 0,
    playAcc: 0,
    justUnlockedNami: false,
    notice: "",
    sticks: 0,
    kokuSum: 0,
    damageByInc: {},
    tookMachi: false,
    tookKaeri: false,
    bestNew: false,
    savedFinish: false,
    summaryDue: 0,
    copied: false,
  });
  observeStock(profile, state.stock, state.charms);
  void persist();
  hud.update(snapshot());
  renderer.draw(frameView());
}

const handlers = {
  getLanguage,
  onLanguage() {
    const next = getLanguage() === "ja" ? "en" : "ja";
    profile.settings.lang = next;
    setLanguage(next);
    applyChrome();
    void persist();
    hud.update(snapshot());
    renderer.draw(frameView());
  },
  onStart() {
    if (!profile.progress.tutorialDone) startRun({ tutorial: true, seed: TUTORIAL_SEED, difficulty: "usu" });
    else startRun({ tutorial: false, seed: freshSeed(), difficulty: state.nextDifficulty });
  },
  onDifficulty(id) {
    if (state.mode !== "title") return;
    if (id === "nami" && !namiOpen()) return;
    state.nextDifficulty = id;
    hud.update(snapshot());
  },
  onCodex() {
    if (state.overlay === "codex") closeOverlay();
    else openOverlay("codex");
  },
  onSettings() {
    if (state.overlay === "settings") closeOverlay();
    else openOverlay("settings");
  },
  onClear() {
    state.selectedSlot = null;
    state.armedCharm = null;
    state.notice = "";
    hud.update(snapshot());
  },
  onGuideSkip() {
    state.guide.skipT5 = true;
    hud.update(snapshot());
  },
  onGuideNext() {
    state.guide.dismissedT13 = true;
    hud.update(snapshot());
  },
  onSelect(id) {
    if (state.mode !== "prep") return;
    state.selectedInc = id;
    hud.update(snapshot());
  },
  onSlot(censer, index) {
    if (state.mode !== "prep") return;
    const current = state.slots[censer][index];
    if (current) {
      state.selectedCenser = censer;
      state.selectedSlot = index;
      state.selectedInc = current.inc;
      state.notice = "";
      hud.update(snapshot());
      return;
    }
    if (used(state.selectedInc) >= (state.stock[state.selectedInc] || 0)) {
      state.notice = t("proto.noStock");
      hud.update(snapshot());
      return;
    }
    remember();
    state.slots[censer][index] = { inc: state.selectedInc, charm: state.armedCharm || undefined };
    state.selectedCenser = censer;
    state.selectedSlot = index;
    state.armedCharm = null;
    state.notice = "";
    hud.update(snapshot());
  },
  onCharm(id) {
    if (state.mode !== "prep") return;
    const slot = state.selectedSlot == null ? null : state.slots[state.selectedCenser][state.selectedSlot];
    if (!slot) {
      state.armedCharm = state.armedCharm === id ? null : id;
      state.notice = state.armedCharm ? t("proto.charmArmed") : "";
    } else {
      remember();
      slot.charm = slot.charm === id ? undefined : id;
      state.armedCharm = null;
      state.notice = slot.charm ? t("proto.charmOn") : "";
    }
    hud.update(snapshot());
  },
  onRemove() {
    if (state.mode !== "prep" || state.selectedSlot == null) return;
    remember();
    state.slots[state.selectedCenser][state.selectedSlot] = null;
    hud.update(snapshot());
  },
  onUndo() {
    const previous = state.undo.pop();
    if (!previous) return;
    state.slots = previous;
    state.notice = "";
    hud.update(snapshot());
  },
  onBurn() {
    if (state.mode !== "prep") return;
    const diff = catalog.difficulty[state.difficulty];
    const before = state.ki;
    const placed = lines();
    state.battle = runWave(catalog, {
      wave: state.wave,
      censers: placed,
      ki: state.ki,
      hpMul: diff.hpMult,
      tools: state.tools,
    });
    state.battle.kiBefore = before;
    state.battle.contrib = contributions(state.battle, placed);
    for (const row of state.battle.contrib) state.damageByInc[row.inc] = (state.damageByInc[row.inc] || 0) + row.dmg;
    state.sticks += placed.flat().filter(Boolean).length;
    if (profile.settings.sound) audio.play({ type: "begin", wave: state.wave });
    seekPlay(0);
    state.paused = false;
    state.mode = "burn";
    hud.update(snapshot());
  },
  onPause() {
    state.paused = !state.paused;
    state.pausedByOverlay = false;
    hud.update(snapshot());
  },
  onSpeed() {
    state.speed = state.speed === 1 ? 2 : 1;
    hud.update(snapshot());
  },
  onSkip() {
    if (!state.battle) return;
    seekPlay(state.battle.t);
    finishBurn();
  },
  onReplay() {
    if (!state.battle) return;
    state.summaryDue = 0;
    seekPlay(0);
    state.paused = false;
    state.mode = "replay";
    hud.update(snapshot());
  },
  onBackSummary() {
    state.mode = "summary";
    seekPlay(state.battle.t);
    if (state.battle.ki > 0) state.summaryDue = performance.now() + 4000;
    hud.update(snapshot());
  },
  onScrub(value) {
    if (state.mode !== "replay" || !state.battle) return;
    seekPlay(Math.max(0, Math.min(state.battle.t, value)));
    state.paused = true;
    hud.update(snapshot());
    renderer.draw(frameView());
  },
  onAdvance() {
    if (!state.battle || state.mode !== "summary") return;
    state.summaryDue = 0;
    state.ki = state.battle.ki;
    state.kokuSum += state.battle.t;
    observeBattle(profile, state.battle, lines(), catalog.incense, catalog.yokai);
    void persist();
    if (state.ki <= 0) enterResult("lose");
    else if (state.wave < 4) openReward();
    else enterResult("win");
  },
  onCopy() {
    const label = formatSeed(state.seed);
    const done = () => {
      state.copied = true;
      hud.update(snapshot());
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(label).then(done, done);
    else done();
  },
  onSameSeed() {
    startRun({ tutorial: false, seed: state.seed, difficulty: state.runDifficulty });
  },
  onFresh() {
    startRun({ tutorial: false, seed: freshSeed(), difficulty: state.nextDifficulty });
  },
  onTitle() {
    state.mode = "title";
    state.overlay = null;
    state.battle = null;
    state.summaryDue = 0;
    hud.update(snapshot());
    renderer.draw(frameView());
  },
};

function openReward() {
  const scripted = state.tutorial ? scriptedOffer(rewards, state.wave) : null;
  state.offer = scripted
    ? { ids: scripted, subAttempt: 0, scripted: true }
    : rollOffer(catalog, {
        seed: state.seed,
        waveIndex: state.wave,
        stock: state.stock,
        charms: state.charms,
        tools: state.tools,
        seenCharmIds: state.seenCharmIds,
        previousOffer: state.previousOffer,
      });
  state.picked = state.offer.ids[0];
  state.mode = "reward";
  hud.update(snapshot());
  renderer.draw(frameView());
}

function confirmOffer() {
  if (!state.picked) return;
  if (state.picked === "charm:machi") state.tookMachi = true;
  if (state.picked === "charm:kaeri") state.tookKaeri = true;
  applyOffer(catalog, state, state.picked);
  for (const id of state.offer.ids) {
    if (id.startsWith("charm:") && !state.seenCharmIds.includes(id)) state.seenCharmIds.push(id);
  }
  state.previousOffer = state.offer.ids.slice();
  observeStock(profile, state.stock, state.charms);
  void persist();
  state.offer = null;
  state.picked = null;
  state.wave += 1;
  state.mode = "prep";
  state.battle = null;
  hud.update(snapshot());
  renderer.draw(frameView());
}

function enterResult(result) {
  state.runResult = result;
  state.mode = "result";
  if (!state.savedFinish) {
    const prior = profile.best[state.difficulty];
    state.bestNew =
      result === "win" &&
      (prior.clears === 0 ||
        prior.minIncense == null ||
        state.sticks < prior.minIncense ||
        prior.minKoku == null ||
        state.kokuSum < prior.minKoku);
    const outcome = finishRun(profile, {
      seed: state.seed,
      result,
      difficulty: state.difficulty,
      incenseUsed: state.sticks,
      koku: state.kokuSum,
    });
    state.justUnlockedNami = outcome.unlockedNami;
    state.savedFinish = true;
    state.nextDifficulty = state.difficulty;
    void persist();
  }
  hud.update(snapshot());
  renderer.draw(frameView());
}

function finishBurn() {
  state.mode = "summary";
  seekPlay(state.battle.t);
  if (profile.settings.sound) audio.play({ type: "end", result: state.battle.result });
  state.summaryDue = state.battle.ki > 0 ? performance.now() + 4000 : 0;
  hud.update(snapshot());
  renderer.draw(frameView());
}

function openOverlay(name) {
  if (!state.paused && (state.mode === "burn" || state.mode === "replay")) {
    state.paused = true;
    state.pausedByOverlay = true;
  }
  state.overlay = name;
  state.overlayStamp += 1;
  hud.update(snapshot());
}

function closeOverlay() {
  state.overlay = null;
  if (state.pausedByOverlay) {
    state.paused = false;
    state.pausedByOverlay = false;
  }
  hud.update(snapshot());
}

function startFromSeed() {
  const seed = parseSeed(state.seedDraft);
  if (seed == null) {
    state.notice = t("settings.badSeed");
    state.overlayStamp += 1;
    hud.update(snapshot());
    return;
  }
  closeOverlay();
  startRun({ tutorial: false, seed, difficulty: state.nextDifficulty });
}

function exportSave() {
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "koawase-save.json";
  link.click();
  URL.revokeObjectURL(link.href);
}

function importSave(file) {
  file.text().then((text) => {
    profile = normalizeProfile(JSON.parse(text));
    applyChrome();
    setLanguage(profile.settings.lang);
    state.overlayStamp += 1;
    void persist();
    hud.update(snapshot());
  }).catch(() => {
    state.notice = t("settings.badSeed");
    state.overlayStamp += 1;
    hud.update(snapshot());
  });
}

function applyChrome() {
  document.documentElement.lang = profile.settings.lang === "en" ? "en" : "ja";
  document.documentElement.dataset.text = String(Math.round(profile.settings.textScale * 100));
  document.documentElement.dataset.motion = profile.settings.reducedMotion ? "reduced" : "";
}

function persist() {
  if (!profileAdapter) return Promise.resolve();
  return saveProfile(profileAdapter, profile);
}

function contributions(battle, placed) {
  const rows = [];
  for (let c = 0; c < 2; c++) {
    for (let s = 0; s < 4; s++) {
      const slot = placed[c][s];
      if (!slot) continue;
      let dmg = 0;
      let miss = false;
      let unfired = false;
      for (const event of battle.events) {
        if (event.censer !== c || event.slot !== s) continue;
        if (event.type === "damage") dmg += event.amount;
        if (event.type === "burst" && event.miss) miss = true;
        if (event.type === "unfired") unfired = true;
      }
      rows.push({ c, s, inc: slot.inc, dmg, miss, unfired });
    }
  }
  return rows;
}

function replayNotes() {
  if (state.mode !== "replay" || !state.battle) return [];
  const notes = [];
  for (const leak of state.battle.leaks) {
    if (leak.t <= state.playT + 1e-9) notes.push(`${t("proto.replayLeak")} ${t(`enemy.${leak.kind}.name`)}`);
  }
  for (let c = 0; c < 2; c++) {
    const band = bandAt(state.battle, lines(), state.playT, c);
    if (band) notes.push(`${t("proto.replayBurn")} ${t(`incense.${band.inc}.name`)}`);
  }
  if (state.playT >= state.battle.t - 1e-9) {
    for (const event of state.battle.events) {
      if (event.type === "unfired") notes.push(`${t("proto.replayUnfired")} ${t(`charm.${event.charm}.name`)}`);
    }
  }
  return notes;
}

function slotLive(view) {
  if (!state.battle) return [];
  const out = [];
  const placed = lines();
  for (let c = 0; c < 2; c++) {
    const band = bandAt(state.battle, placed, state.playT, c);
    if (!band) continue;
    const burn = incense[band.inc].burn || 1;
    const douse = !band.hoka && (view.actors || []).some((actor) => actor.kind === "shimobai" && Math.abs(actor.y - catalog.corridor.censers[c].y) <= band.half);
    out.push({
      censer: c,
      index: band.slot,
      meter: Math.max(0, 1 - (state.playT - band.t) / burn),
      seal: true,
      douse,
    });
  }
  const waiting = new Map();
  for (const event of state.battle.events) {
    if (event.t > state.playT + 1e-9) break;
    if (event.type === "wait") waiting.set(event.censer, event);
    if (event.type === "light") waiting.delete(event.censer);
  }
  for (const event of waiting.values()) out.push({ censer: event.censer, index: event.slot, wait: `${event.have}/${event.need}` });
  if (state.playT >= state.battle.t - 1e-6) {
    for (const event of state.battle.events) {
      if (event.type === "burst" && event.miss) out.push({ censer: event.censer, index: event.slot, miss: true });
      if (event.type === "unfired") out.push({ censer: event.censer, index: event.slot, unfired: true });
    }
  }
  return out;
}

function burningSlot() {
  if (!state.battle) return null;
  const placed = lines();
  for (let c = 0; c < 2; c++) {
    const band = bandAt(state.battle, placed, state.playT, c);
    if (band) return { censer: c, index: band.slot };
  }
  return null;
}

async function boot() {
  profileAdapter = browserProfileAdapter() || createMemoryAdapter();
  profile = await loadProfile(profileAdapter);
  setLanguage(profile.settings.lang);
  applyChrome();
  state.ki = catalog.difficulty.usu.ki;
  hud = mountHud(document.querySelector("#app"), handlers, incenseIds);
  renderer = createRenderer(hud.canvas);
  const fit = () => {
    hud.layout();
    renderer.resize();
  };
  fit();
  window.addEventListener("resize", fit);
  window.addEventListener("keydown", onKey);
  window.addEventListener("blur", pauseForFocus);
  window.addEventListener("focus", () => {
    state.focusClamp = true;
  });
  document.addEventListener("visibilitychange", () => {
    state.focusClamp = true;
    if (document.hidden) pauseForFocus();
  });
  hud.update(snapshot());
  requestAnimationFrame(loop);
}

let last = performance.now();
function loop(now) {
  let frameDt = now - last;
  last = now;
  if (state.focusClamp) {
    frameDt = Math.min(100, frameDt);
    state.focusClamp = false;
  }
  const playing = (state.mode === "burn" || state.mode === "replay") && !state.paused && !state.overlay;
  if (playing && state.battle) {
    const rate = state.mode === "replay" ? 1 : state.speed;
    const stepped = advancePlayback(
      {
        playTick: state.playTick,
        playAcc: state.playAcc,
        focusClamp: false,
        speed: rate,
        msPerKoku: rules.msPerKoku,
        battleT: state.battle.t,
      },
      frameDt,
    );
    state.playTick = stepped.playTick;
    state.playAcc = stepped.playAcc;
    state.playT = stepped.playT;
    if (stepped.done) {
      if (state.mode === "burn") finishBurn();
      else state.paused = true;
    }
  }
  if (state.mode === "summary" && state.summaryDue && !state.overlay && now >= state.summaryDue) {
    handlers.onAdvance();
  }
  renderer.draw(frameView());
  if (state.mode === "burn" || state.mode === "replay" || (state.tutorial && state.mode === "prep")) hud.update(snapshot());
  requestAnimationFrame(loop);
}

function pauseForFocus() {
  state.focusClamp = true;
  if (state.mode === "burn" || state.mode === "replay") {
    state.paused = true;
    state.pausedByOverlay = false;
    if (hud) hud.update(snapshot());
  }
}

function onKey(event) {
  const typing = event.target && (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA");
  if (typing && event.key !== "Escape") return;
  if (event.repeat) return;
  if (event.key === "Escape") {
    if (state.overlay) closeOverlay();
    else handlers.onClear();
    return;
  }
  if (event.key === "c" || event.key === "C") {
    handlers.onCodex();
    return;
  }
  if (state.overlay) return;
  if ((event.key === "z" || event.key === "Z") && state.mode === "prep") {
    handlers.onUndo();
    return;
  }
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const at = Math.max(0, incenseIds.indexOf(state.selectedInc));
    const step = event.key === "ArrowRight" ? 1 : -1;
    handlers.onSelect(incenseIds[(at + step + incenseIds.length) % incenseIds.length]);
    return;
  }
  if (event.key >= "1" && event.key <= "4" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    handlers.onSlot(event.shiftKey ? 1 : 0, Number(event.key) - 1);
    return;
  }
  if (event.key === "Delete" || event.key === "Backspace") {
    handlers.onRemove();
    return;
  }
  if (event.key === "f" || event.key === "F") {
    handlers.onSpeed();
    return;
  }
  if (event.key === "p" || event.key === "P") {
    if (state.mode === "burn" || state.mode === "replay") handlers.onPause();
    return;
  }
  if (event.key === "Enter" && state.mode === "prep") handlers.onBurn();
  else if (event.key === " ") {
    event.preventDefault();
    if (state.mode === "prep") handlers.onBurn();
    else if (state.mode === "burn") handlers.onSkip();
    else if (state.mode === "replay") handlers.onPause();
  }
}

function emptyCensers() {
  return [0, 1].map((index) => ({
    y: catalog.corridor.censers[index].y,
    burning: false,
    band: null,
  }));
}

function playbackAt(result, placed, playT, kiStart) {
  const intervals = slowIntervals(
    result.events,
    placed,
    catalog.incense,
    catalog.corridor.censers.map((censer) => censer.y),
    widen(),
  );
  const born = new Map();
  for (const event of result.events) {
    if (event.type === "spawn") {
      born.set(event.uid, { ...event, spawnT: event.t, endT: null, stuns: [], spdMul: 100 });
    } else if ((event.type === "purify" || event.type === "reach") && born.has(event.uid)) {
      const actor = born.get(event.uid);
      actor.endT = event.t;
      actor.endKind = event.type;
      if (event.type === "reach") actor.drop = event.ki;
    } else if (event.type === "burst" && placed[event.censer]?.[event.slot]) {
      const def = incense[placed[event.censer][event.slot].inc];
      if (!def.stun) continue;
      for (const uid of event.targets) {
        const actor = born.get(uid);
        if (!actor) continue;
        actor.stuns.push({ tick: event.tick, left: Math.round(def.stun * 100 * (yokai[actor.yokai].stunMult ?? 1)) });
      }
    } else if (event.type === "phase" && born.has(event.uid)) {
      const actor = born.get(event.uid);
      actor.spdMul = Math.round(yokai[actor.yokai].phases[0].speedMult * 100);
      actor.phase = 1;
      actor.phaseT = event.t;
    }
  }
  const recent = new Map();
  if (profile.settings.damageNumbers) {
    for (const event of result.events) {
      if (event.type !== "damage" || event.t > playT + 1e-9 || playT - event.t > 0.6) continue;
      recent.set(event.uid, (recent.get(event.uid) || 0) + event.amount);
    }
  }
  const actors = [];
  let altarFlash = false;
  let kiDrop = "";
  let phaseNote = false;
  for (const actor of born.values()) {
    if (actor.spawnT > playT + 1e-9) continue;
    const gone = actor.endT != null && actor.endT <= playT + 1e-9;
    let fade = null;
    let dot = false;
    if (gone) {
      if (actor.endKind === "reach" && playT - actor.endT < 0.45) {
        altarFlash = true;
        kiDrop = `−${actor.drop}`;
      }
      if (actor.endKind !== "purify") continue;
      const ageSec = (playT - actor.endT) * (rules.msPerKoku / 1000);
      if (ageSec > 1) continue;
      if (ageSec <= 0.6) fade = 1 - ageSec / 0.6;
      else dot = true;
    }
    if (actor.phaseT != null && playT - actor.phaseT < 1.2) phaseNote = true;
    const until = Math.min(playT, actor.endT ?? playT);
    const spec = yokai[actor.yokai];
    const y = walkActor(
      {
        spawnT: actor.spawnT,
        until,
        spd100: Math.round(spec.speed * 100),
        spdMul: actor.spdMul,
        stuns: actor.stuns,
        fly: spec.flags?.includes("fly") || false,
      },
      intervals,
    );
    const tickNow = Math.floor(until * 10);
    const yScaled = y * 100;
    const slow = !spec.flags?.includes("fly") && intervals.some((band) => band.slowPct && tickNow >= band.start && tickNow < band.end && Math.abs(yScaled - band.y) <= band.half);
    const amount = recent.get(actor.uid);
    actors.push({
      uid: actor.uid,
      kind: actor.yokai,
      phase: actor.phase || 0,
      tick: tickNow,
      y,
      fade,
      dot,
      slow,
      dmg: amount ? formatAmount(amount) : "",
    });
  }
  return {
    actors,
    altarFlash,
    kiDrop,
    phaseNote,
    censers: [0, 1].map((index) => {
      const band = bandAt(result, placed, playT, index);
      return { y: catalog.corridor.censers[index].y, burning: !!band, side: index === 1 ? "right" : "left", band };
    }),
    ki: kiAt(result, playT, kiStart),
  };
}

function formatAmount(amount) {
  const value = amount / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function bandAt(result, placed, playT, censer) {
  let active = null;
  for (const event of result.events) {
    if (event.t > playT + 1e-9) break;
    if (event.censer !== censer) continue;
    if (event.type === "light") active = event;
    if (event.type === "burnout" && active && active.slot === event.slot) active = null;
  }
  if (!active || !placed[censer]?.[active.slot]) return null;
  const def = incense[placed[censer][active.slot].inc];
  return {
    half: def.half + widen(),
    color: SEI_COLOR[def.sei],
    sei: def.sei,
    kind: def.kind,
    hoka: !!def.hoka,
    t: active.t,
    age: Math.max(0, playT - active.t),
    inc: placed[censer][active.slot].inc,
    slot: active.slot,
  };
}

function kiAt(result, playT, kiStart) {
  let ki = kiStart;
  for (const event of result.events) {
    if (event.t > playT + 1e-9) break;
    if (event.type === "reach") ki -= event.ki;
  }
  return ki;
}

boot();
