import incense from "../data/incense.json" with { type: "json" };
import { getLanguage, onLanguage, t } from "../i18n/index.js";

function incenseSei(id) {
  return incense[id]?.sei || "rin";
}

export function mountHud(root, handlers, incenseIds) {
  const app = el("div", "playfield");
  const sideL = el("aside", "side side-l");
  const sideLTitle = el("h2");
  const sideLBody = el("p");
  sideL.append(sideLTitle, sideLBody);
  const sideR = el("aside", "side side-r");
  const sideRTitle = el("h2");
  const sideRBody = el("p");
  const sideRCodex = button("");
  sideR.append(sideRTitle, sideRBody, sideRCodex);
  sideRCodex.addEventListener("click", () => handlers.onCodex());
  const scaler = el("div", "board-scaler");
  const board = el("div", "board");
  const header = el("header", "top");
  const brand = el("div", "brand");
  const title = el("h1", "title");
  const kicker = el("p", "kicker");
  brand.append(title, kicker);
  const stats = el("div", "stats");
  const ki = el("div", "stat");
  const kiValue = el("b");
  const kiLabel = el("span");
  ki.append(kiValue, kiLabel);
  const phase = el("div", "stat");
  const phaseValue = el("b");
  const phaseLabel = el("span");
  phase.append(phaseValue, phaseLabel);
  stats.append(ki, phase);
  const lang = button("");
  const codexBtn = button("");
  const settingsBtn = button("");
  header.append(brand, stats, codexBtn, settingsBtn, lang);

  const stage = el("div", "stage");
  const canvas = el("canvas");
  stage.append(canvas);

  const dock = el("footer", "dock");
  const titleBlock = el("div", "title-block");
  const startBtn = button("primary");
  const titleRow = el("div", "row");
  const usuBtn = button("");
  const namiBtn = button("");
  titleRow.append(usuBtn, namiBtn);
  const locked = el("p", "locked");
  const fiction = el("p", "fiction");
  titleBlock.append(startBtn, titleRow, locked, fiction);
  const guide = el("div", "guide");
  const guideText = el("p");
  const guideSkip = button("");
  const guideNext = button("");
  guide.append(guideText, guideSkip, guideNext);
  guide.hidden = true;
  const timeline = el("div", "timeline");
  const notes = el("p", "notes");
  const scrub = document.createElement("input");
  scrub.type = "range";
  scrub.min = "0";
  scrub.step = "0.1";
  scrub.className = "scrub";
  const wave = el("p", "wave");
  const coming = el("p", "coming");
  const censerRows = [0, 1].map((censer) => {
    const row = el("div", "censer");
    const label = el("span", "censer-label");
    const slots = el("div", "slots");
    const buttons = [];
    const links = [];
    for (let i = 0; i < 4; i++) {
      const slot = button("slot");
      const slotName = el("span", "slot-name");
      const slotMark = el("span", "slot-mark");
      const slotMeter = el("i", "meter");
      slot.append(slotName, slotMark, slotMeter);
      slot.addEventListener("click", () => handlers.onSlot(censer, i));
      slot.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        handlers.onClear();
      });
      buttons.push({ slot, slotName, slotMark, slotMeter });
      slots.append(slot);
      if (i < 3) {
        const link = el("span", "link");
        links.push(link);
        slots.append(link);
      }
    }
    row.classList.add(censer === 0 ? "censer-a" : "censer-b");
    row.append(label, slots);
    return { row, label, buttons, links };
  });
  const palette = el("div", "palette");
  const cards = incenseIds.map((id) => {
    const card = button("card");
    const name = el("span", "card-name");
    const desc = el("span", "card-desc");
    const count = el("span", "card-count");
    card.append(name, desc, count);
    card.addEventListener("click", () => handlers.onSelect(id));
    palette.append(card);
    return { id, card, name, desc, count };
  });
  const charmRow = el("div", "row");
  const toolLine = el("p", "tools");
  const actions = el("div", "row");
  const undo = button("");
  const remove = button("");
  const burn = button("primary seal");
  const pause = button("");
  const speed = button("");
  const skip = button("");
  const replay = button("");
  const backSummary = button("");
  const advance = button("primary");
  const copy = button("");
  const same = button("");
  const fresh = button("");
  const toTitle = button("");
  actions.append(undo, remove, burn, pause, speed, skip, replay, backSummary, advance, copy, same, fresh, toTitle);
  const hand = el("div", "hand");
  const hint = el("p", "hint");
  const summary = el("div", "summary");
  const offer = el("div", "offer");
  const result = el("div", "result");
  summary.hidden = true;
  offer.hidden = true;
  result.hidden = true;
  const overlay = el("div", "overlay");
  overlay.hidden = true;
  const handTools = el("div", "hand-tools");
  handTools.append(actions, charmRow, toolLine);
  hand.append(handTools, palette, burn);
  board.append(
    canvas,
    header,
    guide,
    wave,
    coming,
    timeline,
    notes,
    scrub,
    censerRows[0].row,
    censerRows[1].row,
    hand,
    hint,
    summary,
    offer,
    result,
    titleBlock,
    overlay,
  );
  scaler.append(board);
  app.append(sideL, scaler, sideR);
  root.replaceChildren(app);

  const charmButtons = new Map();

  function labels() {
    title.textContent = t("game.title");
    kiLabel.textContent = t("proto.remaining");
    startBtn.textContent = t("title.start");
    codexBtn.textContent = t("title.codex");
    settingsBtn.textContent = t("title.settings");
    fiction.textContent = t("title.fiction");
    usuBtn.textContent = t("proto.diffUsu");
    namiBtn.textContent = t("proto.diffNami");
    undo.textContent = t("proto.undo");
    remove.textContent = t("proto.remove");
    burn.textContent = t("proto.burnBtn");
    skip.textContent = t("proto.skip");
    replay.textContent = t("proto.replay");
    backSummary.textContent = t("proto.backSummary");
    copy.textContent = t("proto.copy");
    same.textContent = t("proto.sameSeed");
    fresh.textContent = t("proto.fresh");
    toTitle.textContent = t("proto.toTitle");
    guideSkip.textContent = t("guide.skip");
    guideNext.textContent = t("guide.next");
    lang.textContent = t(handlers.getLanguage() === "ja" ? "hud.lang.toEn" : "hud.lang.toJa");
    for (const card of cards) {
      card.name.textContent = t(`incense.${card.id}.name`);
      card.desc.textContent = t(`incense.${card.id}.desc`);
    }
    censerRows[0].label.textContent = t("proto.censerA");
    censerRows[1].label.textContent = t("proto.censerB");
    offer.dataset.key = "";
    summary.dataset.key = "";
    summary.replaceChildren();
    result.replaceChildren();
    overlay.dataset.key = "";
  }

  function update(state) {
    const onTitle = state.mode === "title";
    const editing = state.mode === "prep";
    const playing = state.mode === "burn" || state.mode === "replay";
    kicker.textContent = onTitle ? "" : `${state.difficulty === "usu" ? t("proto.diffUsu") : t("proto.diffNami")} · ${state.wave}/4`;
    kiValue.textContent = String(state.kiShown);
    phaseValue.textContent =
      state.mode === "prep"
        ? t("proto.prep")
        : state.mode === "burn"
          ? t("proto.burn")
          : state.mode === "summary"
            ? t("proto.summary")
            : state.mode === "reward"
              ? t("proto.rewardTitle")
        : state.mode === "replay"
          ? t("proto.replay")
          : state.mode === "title"
            ? t("proto.diffUsu")
            : state.runResult === "win"
              ? t("proto.win")
              : t("proto.lose");
    phaseLabel.textContent = playing ? `${state.clock} ${t("proto.clock")}` : "";
    phaseLabel.classList.toggle("is-guide", state.guideId === "t11");
    titleBlock.hidden = !onTitle;
    titleRow.hidden = !state.showDifficulty;
    usuBtn.classList.toggle("is-on", state.difficulty === "usu");
    namiBtn.classList.toggle("is-on", state.difficulty === "nami");
    namiBtn.disabled = !state.namiUnlocked;
    namiBtn.textContent = state.namiUnlocked ? t("proto.diffNami") : `${t("title.lockMark")} ${t("proto.diffNami")}`;
    locked.hidden = state.namiUnlocked || !onTitle;
    locked.textContent = t("title.locked");
    wave.hidden = onTitle;
    coming.hidden = onTitle || state.mode === "reward" || state.mode === "result";
    timeline.hidden = onTitle || state.mode === "reward" || state.mode === "result";
    notes.hidden = state.mode !== "replay";
    scrub.hidden = state.mode !== "replay";
    censerRows[0].row.hidden = onTitle;
    censerRows[1].row.hidden = onTitle;
    palette.hidden = onTitle;
    charmRow.hidden = onTitle;
    toolLine.hidden = onTitle;
    wave.textContent = `${t("proto.waveOf")} ${state.wave}/4`;
    coming.textContent = `${t("proto.coming")}: ${state.coming}`;
    paintTimeline(state);
    paintGuide(state);
    notes.textContent = (state.replayNotes || []).join("  ");
    if (state.mode === "replay" && state.battle) {
      scrub.max = String(state.battle.t);
      if (document.activeElement !== scrub) scrub.value = String(state.playT);
    }
    for (let c = 0; c < 2; c++) {
      for (let i = 0; i < 4; i++) {
        const slot = state.slots[c][i];
        const buttonEl = censerRows[c].buttons[i].slot;
        const live = (state.slotLive || []).find((row) => row.censer === c && row.index === i);
        buttonEl.disabled = !editing;
        buttonEl.classList.toggle("is-selected", state.selectedCenser === c && state.selectedSlot === i);
        buttonEl.classList.toggle("is-guide", (state.guideId === "t3" && state.guideSlot?.censer === c && state.guideSlot?.index === i) || (state.guideId === "t5" && c === 0 && i < 2));
        buttonEl.classList.toggle("is-wait", !!live?.wait);
        buttonEl.classList.toggle("is-miss", !!live?.miss);
        buttonEl.classList.toggle("is-unfired", !!live?.unfired);
        const name = censerRows[c].buttons[i].slotName;
        const mark = censerRows[c].buttons[i].slotMark;
        const meter = censerRows[c].buttons[i].slotMeter;
        if (!slot) name.textContent = `${i + 1}  ${t("proto.empty")}`;
        else {
          const charm = slot.charm ? ` · ${t(`charm.${slot.charm}.name`)}` : "";
          const symbol = t(`sei.mark.${incenseSei(slot.inc)}`);
          name.textContent = `${symbol} ${t(`incense.${slot.inc}.name`)}${charm}`;
        }
        mark.textContent = live?.douse ? "×2" : live?.wait ? `${live.wait}` : live?.miss ? t("proto.miss") : live?.unfired ? "×" : live?.seal ? t("proto.seal") : "";
        meter.style.width = live?.meter != null ? `${Math.round(live.meter * 100)}%` : "0%";
      }
      for (let i = 0; i < 3; i++) {
        const mark = state.links[c][i];
        const link = censerRows[c].links[i];
        link.textContent = mark === "jo" ? t("proto.jo") : mark === "shoku" ? t("proto.shoku") : "";
        link.title = mark === "shoku" ? t("proto.shokuMean") : "";
        link.classList.toggle("is-jo", mark === "jo");
        link.classList.toggle("is-shoku", mark === "shoku");
      }
    }
    for (const card of cards) {
      const left = (state.stock[card.id] || 0) - state.used[card.id];
      card.count.textContent = String(Math.max(0, left));
      card.card.disabled = !editing;
      card.card.classList.toggle("is-selected", state.selectedInc === card.id);
      card.card.classList.toggle("is-poor", left <= 0);
      card.card.classList.toggle("is-guide", state.guideId === "t1" && card.id === "rin_fuse");
    }
    syncCharms(state, editing);
    const toolNames = state.tools.map((id) => t(`tool.${id}.name`));
    toolLine.textContent = `${t("proto.tools")}: ${toolNames.length ? toolNames.join(" · ") : t("proto.noneTools")}`;
    undo.hidden = !editing;
    undo.disabled = !state.canUndo;
    remove.disabled = !editing || state.selectedSlot == null || !state.slots[state.selectedCenser][state.selectedSlot];
    remove.hidden = onTitle;
    burn.hidden = !editing;
    burn.classList.toggle("is-guide", state.guideId === "t2");
    pause.hidden = !playing;
    speed.hidden = state.mode !== "burn";
    skip.hidden = state.mode !== "burn";
    replay.hidden = state.mode !== "summary";
    backSummary.hidden = state.mode !== "replay";
    advance.hidden = state.mode !== "summary";
    advance.textContent = state.summaryNext === "reward" ? t("proto.toReward") : t("proto.toResult");
    copy.hidden = state.mode !== "result";
    same.hidden = state.mode !== "result";
    fresh.hidden = state.mode !== "result";
    toTitle.hidden = state.mode !== "result";
    actions.hidden = onTitle;
    pause.textContent = state.paused ? t("hud.resume") : t("hud.pause");
    speed.textContent = `×${state.speed}`;
    hint.hidden = !state.notice;
    hint.textContent = state.notice || "";
    sideLTitle.textContent = `${t("proto.waveOf")} ${state.wave}/4`;
    sideLBody.textContent = `${t("proto.remaining")} ${state.kiShown}\n${t("proto.coming")}: ${state.coming}`;
    const picked = state.selectedInc;
    sideRTitle.textContent = picked ? t(`incense.${picked}.name`) : t("title.codex");
    sideRBody.textContent = picked ? `${t(`sei.mark.${incenseSei(picked)}`)} ${t(`sei.${incenseSei(picked)}`)} — ${t(`incense.${picked}.desc`)}` : "";
    sideRCodex.textContent = t("title.codex");
    summary.hidden = state.mode !== "summary";
    offer.hidden = state.mode !== "reward";
    result.hidden = state.mode !== "result";
    if (state.mode === "summary" && state.battle) fillSummary(summary, state.battle);
    else summary.replaceChildren();
    if (state.mode === "reward" && state.offer) fillOffer(offer, state);
    else {
      offer.replaceChildren();
      offer.dataset.key = "";
    }
    if (state.mode === "result") fillResult(result, state);
    else result.replaceChildren();
    codexBtn.classList.toggle("is-guide", state.guideId === "t12");
    paintOverlay(state);
    if (dock.dataset.mode !== state.mode) {
      dock.dataset.mode = state.mode;
      const focus = state.mode === "summary" ? summary : state.mode === "reward" ? offer : state.mode === "result" ? result : null;
      if (focus) focus.scrollIntoView({ block: "nearest" });
    }
  }

  function paintGuide(state) {
    guide.hidden = !state.guideId;
    if (!state.guideId) {
      guideText.textContent = "";
      return;
    }
    guide.dataset.step = state.guideId;
    guideText.textContent = t(`guide.${state.guideId}`);
    guideSkip.hidden = state.guideId !== "t5";
    guideNext.hidden = state.guideId !== "t13";
    summary.classList.toggle("is-guide", state.guideId === "t4" || state.guideId === "t8");
    offer.classList.toggle("is-guide", state.guideId === "t9");
    timeline.classList.toggle("is-guide", state.guideId === "t6");
  }

  function paintTimeline(state) {
    const key = (state.timeline || []).map((mark) => `${mark.yokai}@${mark.left}`).join("|");
    if (timeline.dataset.key === key) return;
    timeline.dataset.key = key;
    timeline.replaceChildren();
    for (const mark of state.timeline || []) {
      const pip = el("span", "pip");
      pip.style.left = `${mark.left}%`;
      pip.textContent = mark.seen ? mark.name : "·";
      pip.title = mark.name;
      if (mark.yokai === "maihogo") pip.dataset.yokai = "maihogo";
      timeline.append(pip);
    }
  }

  function paintOverlay(state) {
    overlay.hidden = !state.overlay;
    if (!state.overlay) {
      overlay.replaceChildren();
      overlay.dataset.key = "";
      return;
    }
    const key = `${state.overlay}:${state.codexTab}:${handlers.getLanguage()}:${state.overlayStamp}`;
    if (overlay.dataset.key === key) return;
    overlay.dataset.key = key;
    overlay.replaceChildren();
    const panel = el("div", "panel");
    if (state.overlay === "codex") panel.append(codexPanel(state));
    else panel.append(settingsPanel(state));
    overlay.append(panel);
  }

  function syncCharms(state, editing) {
    const ids = state.charms.join("|");
    if (charmRow.dataset.ids !== ids) {
      charmRow.dataset.ids = ids;
      charmRow.replaceChildren();
      charmButtons.clear();
      for (const id of state.charms) {
        const buttonEl = button("charm");
        buttonEl.addEventListener("click", () => handlers.onCharm(id));
        charmRow.append(buttonEl);
        charmButtons.set(id, buttonEl);
      }
    }
    for (const [id, buttonEl] of charmButtons) {
      buttonEl.textContent = t(`charm.${id}.name`);
      buttonEl.disabled = !editing;
      const selected = state.slots[state.selectedCenser]?.[state.selectedSlot];
      buttonEl.classList.toggle("is-on", state.armedCharm === id || selected?.charm === id);
      buttonEl.classList.toggle("is-guide", (state.guideId === "t7" && id === "iri") || (state.guideId === "t10" && id === "machi") || (state.guideId === "t10p" && id === "kaeri"));
    }
  }

  lang.addEventListener("click", () => handlers.onLanguage());
  codexBtn.addEventListener("click", () => handlers.onCodex());
  settingsBtn.addEventListener("click", () => handlers.onSettings());
  startBtn.addEventListener("click", () => handlers.onStart());
  usuBtn.addEventListener("click", () => handlers.onDifficulty("usu"));
  namiBtn.addEventListener("click", () => handlers.onDifficulty("nami"));
  guideSkip.addEventListener("click", () => handlers.onGuideSkip());
  guideNext.addEventListener("click", () => handlers.onGuideNext());
  undo.addEventListener("click", () => handlers.onUndo());
  replay.addEventListener("click", () => handlers.onReplay());
  backSummary.addEventListener("click", () => handlers.onBackSummary());
  copy.addEventListener("click", () => handlers.onCopy());
  toTitle.addEventListener("click", () => handlers.onTitle());
  scrub.addEventListener("input", () => handlers.onScrub(Number(scrub.value)));
  remove.addEventListener("click", () => handlers.onRemove());
  burn.addEventListener("click", () => handlers.onBurn());
  pause.addEventListener("click", () => handlers.onPause());
  speed.addEventListener("click", () => handlers.onSpeed());
  skip.addEventListener("click", () => handlers.onSkip());
  advance.addEventListener("click", () => handlers.onAdvance());
  same.addEventListener("click", () => handlers.onSameSeed());
  fresh.addEventListener("click", () => handlers.onFresh());
  function layout() {
    const width = app.clientWidth;
    const height = app.clientHeight;
    if (width < 20 || height < 20) return;
    const scale = Math.min(width / 540, height / 960);
    const boardW = 540 * scale;
    const boardH = 960 * scale;
    scaler.style.width = `${boardW}px`;
    scaler.style.height = `${boardH}px`;
    scaler.style.left = `${(width - boardW) / 2}px`;
    scaler.style.top = `${(height - boardH) / 2}px`;
    board.style.transform = `scale(${scale})`;
    app.classList.toggle("show-sides", width - boardW >= 320);
  }

  onLanguage(labels);
  labels();
  new ResizeObserver(() => layout()).observe(app);
  layout();
  return { canvas, update, layout };
}

function fillSummary(node, battle) {
  const key = `${getLanguage()}|${battle.t}:${battle.ki}:${battle.leaks.length}`;
  if (node.dataset.key === key && node.childElementCount) return;
  node.dataset.key = key;
  node.replaceChildren();
  const title = el("h2");
  title.textContent = t("proto.summary");
  const line = el("p");
  const purified = battle.events.filter((event) => event.type === "purify").length;
  line.textContent = `${t("proto.purified")} ${purified} · ${t("proto.leaked")} ${battle.leaks.length} · ${t("proto.remaining")} ${battle.kiBefore}→${battle.ki}`;
  const list = el("ul");
  const leaks = battle.leaks.length ? battle.leaks : [{ kind: null }];
  for (const leak of leaks) {
    const item = el("li");
    item.textContent = leak.kind ? t(`enemy.${leak.kind}.name`) : t("proto.none");
    list.append(item);
  }
  const bars = el("div", "bars");
  const cap = el("p");
  cap.textContent = t("proto.contrib");
  bars.append(cap);
  const max = Math.max(1, ...battle.contrib.map((row) => row.dmg));
  for (const row of battle.contrib) {
    const bar = el("div", "bar");
    const label = el("span");
    const marks = [row.miss ? t("proto.miss") : "", row.unfired ? t("proto.unfired") : ""].filter(Boolean).join(" ");
    label.textContent = `${t(`incense.${row.inc}.name`)} ${formatAmount(row.dmg)}${marks ? " " + marks : ""}`;
    const track = el("i");
    track.style.width = `${Math.round((row.dmg / max) * 100)}%`;
    bar.append(label, track);
    if (row.miss || row.unfired) bar.classList.add("is-mark");
    bars.append(bar);
  }
  node.append(title, line, list, bars);
}

function fillOffer(node, state) {
  const key = `${getLanguage()}|${state.offer.ids.join("|")}`;
  if (node.dataset.key === key && node.childElementCount) {
    for (const card of node.querySelectorAll(".choice")) {
      card.classList.toggle("is-selected", card.dataset.id === state.picked);
    }
    return;
  }
  node.dataset.key = key;
  node.replaceChildren();
  const title = el("h2");
  title.textContent = t("proto.rewardTitle");
  node.append(title);
  state.offer.ids.forEach((id, index) => {
    const card = button("choice");
    card.dataset.id = id;
    const name = el("b");
    const body = el("span");
    const text = offerText(id, state.known);
    name.textContent = text.name;
    body.textContent = text.body;
    card.append(name, body);
    card.addEventListener("click", () => state.choose(index));
    node.append(card);
  });
  const decide = button("primary");
  decide.textContent = t("proto.decide");
  decide.addEventListener("click", () => state.confirm());
  node.append(decide);
}

function fillResult(node, state) {
  node.replaceChildren();
  const title = el("h2");
  title.textContent = state.runResult === "win" ? t("proto.win") : t("proto.lose");
  const line = el("p");
  line.textContent = `${t("proto.remaining")} ${state.kiShown}`;
  const record = el("p");
  record.textContent = `${t("proto.sticks")} ${state.sticks} · ${t("proto.koku")} ${state.kokuSum} · ${t("proto.topIncense")} ${state.topIncense || t("proto.none")}`;
  const best = el("p");
  best.textContent = state.bestNew ? t("proto.best") : "";
  const seed = el("p", "seed");
  seed.textContent = `${t("proto.seed")} ${state.seedLabel}`;
  const next = el("div", "row");
  if (state.showDifficulty) {
    const usu = button(state.nextDifficulty === "usu" ? "is-on" : "");
    const nami = button(state.nextDifficulty === "nami" ? "is-on" : "");
    usu.textContent = t("proto.diffUsu");
    nami.textContent = state.namiUnlocked ? t("proto.diffNami") : `${t("title.lockMark")} ${t("proto.diffNami")}`;
    nami.disabled = !state.namiUnlocked;
    usu.classList.toggle("is-guide", state.guideId === "t13");
    nami.classList.toggle("is-guide", state.guideId === "t13");
    usu.addEventListener("click", () => state.chooseDifficulty("usu"));
    nami.addEventListener("click", () => state.chooseDifficulty("nami"));
    next.append(usu, nami);
  }
  node.append(title, line, record, best, seed, next);
}

function offerText(id, known) {
  const fresh = known && !known.has(id);
  const mark = fresh ? ` ${t("proto.newMark")}` : "";
  if (id.startsWith("pack:")) {
    const inc = id.slice(5);
    return { name: `${t(`incense.${inc}.name`)} +2${mark}`, body: t(`incense.${inc}.desc`) };
  }
  if (id.startsWith("charm:")) {
    const charm = id.slice(6);
    return { name: `${t(`charm.${charm}.name`)}${mark}`, body: t(`charm.${charm}.desc`) };
  }
  const tool = id.slice(5);
  return { name: `${t(`tool.${tool}.name`)}${mark}`, body: t(`tool.${tool}.desc`) };
}

function codexPanel(state) {
  const wrap = el("div", "codex");
  const tabs = el("div", "row");
  for (const tab of ["incense", "yokai", "charm", "residue", "found"]) {
    const tabBtn = button(state.codexTab === tab ? "is-on" : "");
    tabBtn.textContent = t(`codex.${tab}`);
    tabBtn.addEventListener("click", () => state.openTab(tab));
    tabs.append(tabBtn);
  }
  const body = el("div", "codex-body");
  const page = state.codexPage;
  if (!page || !page.rows.length) {
    const empty = el("p");
    empty.textContent = t("codex.empty");
    body.append(empty);
  } else {
    for (const row of page.rows) {
      const item = el("p", row.known ? "" : "unknown");
      item.textContent = row.text;
      body.append(item);
    }
  }
  const close = button("");
  close.textContent = t("codex.close");
  close.addEventListener("click", () => state.closeOverlay());
  wrap.append(tabs, body, close);
  return wrap;
}

function settingsPanel(state) {
  const wrap = el("div", "settings");
  wrap.append(field(t("settings.lang"), [
    choice(t("hud.lang.toJa") === "English" ? "日本語" : "日本語", state.settings.lang === "ja", () => state.setLang("ja")),
    choice("English", state.settings.lang === "en", () => state.setLang("en")),
  ]));
  wrap.append(field(t("settings.text"), [1, 1.25, 1.5].map((scale) =>
    choice(`${Math.round(scale * 100)}%`, state.settings.textScale === scale, () => state.setText(scale)),
  )));
  wrap.append(check(t("settings.motion"), state.settings.reducedMotion, (on) => state.setFlag("reducedMotion", on)));
  wrap.append(check(t("settings.numbers"), state.settings.damageNumbers, (on) => state.setFlag("damageNumbers", on)));
  wrap.append(field(t("settings.speed"), [1, 2].map((speed) =>
    choice(`×${speed}`, state.settings.speed === speed, () => state.setSpeed(speed)),
  )));
  wrap.append(check(t("settings.sound"), state.settings.sound, (on) => state.setFlag("sound", on)));
  const seed = document.createElement("input");
  seed.type = "text";
  seed.value = state.seedDraft || "";
  seed.addEventListener("input", () => state.setSeedDraft(seed.value));
  const seedGo = button("");
  seedGo.textContent = t("settings.seedGo");
  seedGo.addEventListener("click", () => state.startSeed());
  const seedRow = el("div", "row");
  seedRow.append(seed, seedGo);
  wrap.append(field(t("settings.seed"), [seedRow]));
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "application/json";
  file.addEventListener("change", () => {
    const chosen = file.files && file.files[0];
    if (chosen) state.importFile(chosen);
  });
  const exp = button("");
  exp.textContent = t("settings.export");
  exp.addEventListener("click", () => state.exportSave());
  const reset = button("");
  reset.textContent = t("settings.resetTutorial");
  reset.addEventListener("click", () => state.resetGuide());
  const row = el("div", "row");
  row.append(exp, file, reset);
  wrap.append(row);
  const credits = el("p");
  credits.textContent = t("settings.credits");
  const close = button("");
  close.textContent = t("settings.close");
  close.addEventListener("click", () => state.closeOverlay());
  wrap.append(credits, close);
  return wrap;
}

function field(label, nodes) {
  const box = el("div", "field");
  const name = el("span");
  name.textContent = label;
  const row = el("div", "row");
  for (const node of nodes) row.append(node);
  box.append(name, row);
  return box;
}

function choice(label, on, fn) {
  const node = button(on ? "is-on" : "");
  node.textContent = label;
  node.addEventListener("click", fn);
  return node;
}

function check(label, on, fn) {
  const node = button(on ? "is-on" : "");
  node.textContent = `${label}: ${on ? "on" : "off"}`;
  node.addEventListener("click", () => fn(!on));
  return node;
}

function formatAmount(amount) {
  const value = amount / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function button(className) {
  const node = document.createElement("button");
  node.type = "button";
  if (className) node.className = className;
  return node;
}
