import { getLanguage, onLanguage, t } from "../i18n/index.js";

export function mountHud(root, handlers, incenseIds) {
  const shell = el("div", "shell");
  shell.dataset.mode = "phone";
  const panelL = el("aside", "panel");
  const panelLTitle = el("h2");
  const panelLBody = el("p");
  panelL.append(panelLTitle, panelLBody);
  const panelR = el("aside", "panel");
  const panelRTitle = el("h2");
  const panelRBody = el("p");
  panelR.append(panelRTitle, panelRBody);

  const stage = el("div", "stage");
  const column = el("div", "column");

  const hud = el("header", "hud");
  const ki = el("div", "ki");
  ki.dataset.testid = "hud-ki";
  const lantern = el("span", "emb");
  lantern.textContent = "灯";
  const kiValue = el("b");
  const pips = el("span", "pips");
  ki.append(lantern, kiValue, pips);
  const wave = el("div", "wave");
  wave.dataset.testid = "hud-wave";
  const dots = [0, 1, 2, 3].map(() => el("i"));
  const waveText = el("span");
  wave.append(...dots, waveText);
  const codexBtn = button("icon-btn");
  codexBtn.dataset.testid = "btn-codex";
  const settingsBtn = button("icon-btn");
  settingsBtn.dataset.testid = "btn-settings";
  hud.append(ki, wave, codexBtn, settingsBtn);

  const band = el("div", "band copy");
  band.dataset.testid = "band";
  const w4pic = el("span", "w4-pic");
  w4pic.hidden = true;
  w4pic.append(yokaiSvg("jinou", 26));
  const bandText = el("p");
  bandText.dataset.testid = "tut-line";
  const tutSkip = button("");
  tutSkip.dataset.testid = "tut-skip";
  band.append(w4pic, bandText, tutSkip);

  const hall = el("div", "hall");
  hall.dataset.testid = "hall";
  const canvas = el("canvas");
  const tokoLabel = el("div", "toko-label");
  tokoLabel.dataset.testid = "hall-tokonoma-label";
  const toko = el("div", "toko");
  toko.dataset.testid = "hall-tokonoma";
  const bandGlow = el("div", "band-glow");
  bandGlow.dataset.testid = "band-glow";
  bandGlow.hidden = true;
  const tutPointer = el("div", "tut-pointer");
  tutPointer.dataset.testid = "tut-pointer";
  tutPointer.hidden = true;
  const leakFly = el("div", "leak-fly");
  leakFly.hidden = true;
  const smokeTag = el("div", "smoke-tag");
  smokeTag.hidden = true;
  tutPointer.innerHTML = '<svg viewBox="0 0 54 62" width="54" height="62"><path d="M20 6 Q24 2 28 6 L28 28 L40 30 Q48 32 46 42 L42 56 L18 56 L8 40 Q6 34 12 34 L18 38 Z" fill="#F7F4EC" stroke="#1E1C1A" stroke-width="2.4"/></svg>';
  hall.append(canvas, tokoLabel, toko, bandGlow, tutPointer, smokeTag, leakFly);
  band.addEventListener("click", () => handlers.onBand());

  const lines = el("div", "lines");
  const censerRows = [0, 1].map((censer) => {
    const row = el("div", "line");
    const emb = el("div", "emb");
    emb.textContent = censer === 0 ? "壱" : "弐";
    row.append(emb);
    const slots = [];
    const links = [];
    for (let i = 0; i < 4; i++) {
      const slot = button("slot");
      slot.dataset.testid = `slot-${censer === 0 ? "a" : "b"}${i + 1}`;
      const name = el("b");
      const mark = el("small");
      slot.append(name, mark);
      slots.push({ slot, name, mark });
      row.append(slot);
      if (i < 3) {
        const link = el("span", "link");
        links.push(link);
        row.append(link);
      }
    }
    lines.append(row);
    return { emb, slots, links };
  });

  const charms = el("div", "chips");
  const charmButtons = new Map();
  for (const id of ["iri", "machi", "kaeri"]) {
    const node = button("");
    node.dataset.testid = `charm-${id}`;
    charmButtons.set(id, node);
    charms.append(node);
  }
  const removeBtn = button("");
  removeBtn.dataset.testid = "btn-remove";
  charms.append(removeBtn);

  const hand = el("div", "hand");
  const cards = el("div", "cards");
  const cardNodes = incenseIds.map((id) => {
    const card = button("card");
    card.dataset.testid = `card-${id}`;
    const name = el("b");
    const badge = el("span", "badge");
    card.append(name, badge);
    cards.append(card);
    card.addEventListener("click", () => handlers.onSelect(id));
    return { id, card, name, badge };
  });
  const actions = el("div", "actions");
  const undo = button("");
  undo.dataset.testid = "btn-undo";
  const burn = button("primary");
  burn.dataset.testid = "btn-light";
  actions.append(undo, burn);
  hand.append(cards, actions);

  const burnbar = el("div", "ctrl");
  burnbar.dataset.testid = "battle-ctrl";
  const pause = button("");
  pause.dataset.testid = "btn-pause";
  const speed = button("");
  speed.dataset.testid = "btn-speed";
  const skip = button("");
  skip.dataset.testid = "btn-skip";
  burnbar.append(pause, speed, skip);

  const pad = el("div", "pad");
  const mask = el("div", "tut-mask");
  mask.dataset.testid = "tut-mask";
  mask.hidden = true;
  column.append(hud, band, hall, lines, charms, hand, burnbar, pad, mask);

  const summary = el("section", "sheet copy");
  summary.dataset.testid = "sheet-summary";
  summary.hidden = true;
  const reward = el("section", "sheet copy");
  reward.dataset.testid = "sheet-reward";
  reward.hidden = true;
  const w4 = el("section", "sheet copy");
  w4.dataset.testid = "sheet-w4";
  w4.hidden = true;
  const w4Title = el("h2");
  const w4Pic = el("div", "w4-boss");
  const w4Cards = el("div", "row");
  const w4p1 = el("p");
  const w4p2 = el("p");
  w4Cards.append(w4p1, w4p2);
  const w4Hollow = el("p");
  const w4Wait = el("p");
  const w4Ok = button("primary");
  w4Ok.dataset.testid = "btn-w4-ok";
  w4.append(w4Title, w4Pic, w4Cards, w4Hollow, w4Wait, w4Ok);

  const result = el("section", "result copy");
  result.hidden = true;
  const titleScreen = el("section", "title-screen");
  const titleName = el("h1", "seal");
  const pitch = el("p", "pitch copy");
  const startBtn = button("primary");
  startBtn.dataset.testid = "btn-start";
  const lockRow = el("div", "lock-row");
  const usuBtn = button("diff");
  usuBtn.dataset.testid = "diff-usu";
  const namiBtn = button("diff");
  namiBtn.dataset.testid = "diff-nami";
  lockRow.append(usuBtn, namiBtn);
  const locked = el("p", "sub copy");
  const fiction = el("p", "fiction");
  const lang = button("icon-btn");
  lang.dataset.testid = "btn-lang";
  const titleCodex = button("icon-btn");
  titleCodex.dataset.testid = "btn-codex";
  const titleSettings = button("icon-btn");
  titleSettings.dataset.testid = "btn-settings";
  const titleTools = el("div", "row");
  titleTools.append(lang, titleCodex, titleSettings);
  titleScreen.append(titleName, pitch, startBtn, lockRow, locked, fiction, titleTools);
  titleCodex.addEventListener("click", () => handlers.onCodex());
  titleSettings.addEventListener("click", () => handlers.onSettings());

  const rotate = el("section", "rotate");
  rotate.hidden = true;
  const rotateText = el("p", "pitch");
  rotate.append(rotateText);

  const overlay = el("section", "overlay copy");
  overlay.hidden = true;

  stage.append(column);
  shell.append(panelL, stage, panelR, summary, reward, w4, result, titleScreen, rotate, overlay);
  root.replaceChildren(shell);

  codexBtn.addEventListener("click", () => handlers.onCodex());
  settingsBtn.addEventListener("click", () => handlers.onSettings());
  startBtn.addEventListener("click", () => handlers.onStart());
  usuBtn.addEventListener("click", () => handlers.onDifficulty("usu"));
  namiBtn.addEventListener("click", () => handlers.onDifficulty("nami"));
  lang.addEventListener("click", () => handlers.onLanguage());
  tutSkip.addEventListener("click", () => handlers.onGuideSkip());
  undo.addEventListener("click", () => handlers.onUndo());
  burn.addEventListener("click", () => handlers.onBurn());
  pause.addEventListener("click", () => handlers.onPause());
  speed.addEventListener("click", () => handlers.onSpeed());
  skip.addEventListener("click", () => handlers.onSkip());
  removeBtn.addEventListener("click", () => handlers.onRemove());
  w4Ok.addEventListener("click", () => handlers.onW4Ok());
  mask.addEventListener("pointerdown", (event) => event.preventDefault());
  for (const [id, node] of charmButtons) node.addEventListener("click", () => handlers.onCharm(id));
  censerRows.forEach((row, censer) => {
    row.slots.forEach((slot, index) => slot.slot.addEventListener("click", () => handlers.onSlot(censer, index)));
  });

  function labels() {
    titleName.textContent = t("game.title");
    pitch.textContent = t("title.pitch");
    startBtn.textContent = t("title.start");
    fiction.textContent = t("title.fiction");
    locked.textContent = t("diff.nami.locked");
    usuBtn.textContent = `${t("proto.diffUsu")} ${t("diff.usu.sub")}`;
    lang.textContent = getLanguage() === "ja" ? "EN" : "日本";
    codexBtn.textContent = t("title.codex");
    settingsBtn.textContent = t("title.settings");
    titleCodex.textContent = t("title.codex");
    titleSettings.textContent = t("title.settings");
    undo.textContent = t("btn.undo");
    burn.textContent = t("btn.light");
    skip.textContent = t("btn.skipWave");
    tutSkip.textContent = t("tut.skip");
    removeBtn.textContent = t("proto.remove");
    w4Ok.textContent = t("w4.ok");
    rotateText.textContent = t("rotate.msg");
    for (const card of cardNodes) card.name.textContent = t(`incense.${card.id}.name`);
    for (const [id, node] of charmButtons) node.textContent = t(`charm.${id}.name`);
    censerRows[0].emb.textContent = t("censer.1");
    censerRows[1].emb.textContent = t("censer.2");
  }

  function placeCue(state) {
    const show = !!state.showGlow;
    bandGlow.hidden = !show;
    tutPointer.hidden = !show;
    smokeTag.hidden = !state.smokeTag;
    smokeTag.textContent = state.smokeTag || "";
    const h = hall.clientHeight || 1;
    const laneH = Math.max(40, h - 92);
    const y0 = 30 + ((30 - 16) / 100) * laneH;
    const y1 = 30 + ((30 + 16) / 100) * laneH;
    if (show) {
      bandGlow.style.left = "15%";
      bandGlow.style.width = "70%";
      bandGlow.style.top = `${y0}px`;
      bandGlow.style.height = `${Math.max(28, y1 - y0)}px`;
      const span = Math.max(28, y1 - y0);
      const tip = y0 + Math.min(span - 14, Math.max(20, span * 0.72));
      tutPointer.style.left = "22%";
      tutPointer.style.top = `${tip - 6}px`;
    }
    if (state.smokeTag) {
      smokeTag.style.left = "16%";
      smokeTag.style.top = `${Math.max(4, y0 - 11)}px`;
    }
  }

  function markTarget(id) {
    shell.querySelectorAll("[data-tut-target]").forEach((node) => {
      node.classList.remove("is-tut");
      node.removeAttribute("data-tut-target");
    });
    if (!id) return;
    const node = shell.querySelector(`[data-testid="${id}"]`);
    if (!node) return;
    node.classList.add("is-tut");
    node.dataset.tutTarget = "1";
  }

  let last = null;
  function update(state) {
    last = state;
    const playing = state.mode === "burn" || state.mode === "replay";
    const editing = state.mode === "prep";
    const onTitle = state.mode === "title";
    column.classList.toggle("is-battle", playing);
    column.hidden = onTitle || state.mode === "result" || shell.dataset.mode === "rotate";
    titleScreen.hidden = !onTitle || shell.dataset.mode === "rotate";
    rotate.hidden = shell.dataset.mode !== "rotate";
    kiValue.textContent = String(Math.max(0, state.kiShown));
    pips.replaceChildren();
    const full = state.kiFull || 12;
    const shown = Math.max(0, state.kiShown);
    for (let i = 0; i < Math.min(full, 12); i++) {
      const pip = el("i");
      if (i >= shown) pip.className = "off";
      pips.append(pip);
    }
    dots.forEach((dot, index) => {
      dot.className = index < state.wave - 1 ? "done" : index === state.wave - 1 && !onTitle ? "now" : "";
    });
    waveText.textContent = onTitle ? "" : `${state.wave}/4`;
    band.classList.toggle("is-tut", !!state.tutTarget);
    bandText.textContent = state.band || "";
    const ja = getLanguage() !== "en";
    tokoLabel.classList.toggle("is-en", !ja);
    tokoLabel.replaceChildren();
    if (ja) {
      for (const ch of "床の間") {
        const bit = el("span");
        bit.textContent = ch;
        tokoLabel.append(bit);
      }
    } else tokoLabel.textContent = "Alcove";
    tutSkip.hidden = !state.tutMask && state.tutBeat !== "c1" && state.tutBeat !== "c3";
    mask.hidden = !state.tutMask;
    w4pic.hidden = !state.w4Short;
    placeCue(state);

    censerRows.forEach((row, censer) => {
      row.slots.forEach((slot, index) => {
        const placed = state.slots[censer][index];
        slot.name.textContent = placed ? t(`incense.${placed.inc}.name`) : String(index + 1);
        slot.mark.textContent = placed?.charm ? t(`charm.${placed.charm}.name`) : "";
        slot.slot.classList.toggle("is-on", state.selectedCenser === censer && state.selectedSlot === index);
        slot.slot.disabled = playing;
      });
      row.links.forEach((link, index) => {
        const kind = state.links[censer]?.[index];
        link.textContent = kind === "jo" ? "乗" : kind === "shoku" ? "食" : "";
        link.dataset.testid = `${censer === 0 ? "mark-a" : "mark-b"}${index + 1}`;
        link.onclick = () => handlers.onMark();
      });
    markTarget(state.tutTarget);
    });
    const owned = incenseIds.filter((id) => (state.stock[id] || 0) > 0 || (state.used[id] || 0) > 0);
    for (const card of cardNodes) {
      const count = (state.stock[card.id] || 0) - (state.used[card.id] || 0);
      const have = owned.includes(card.id) || count > 0;
      card.card.hidden = !have;
      card.badge.textContent = have ? `×${Math.max(0, count)}` : "";
      card.card.classList.toggle("is-selected", state.selectedInc === card.id);
      card.card.classList.toggle("is-empty", count <= 0);
      card.card.disabled = !editing;
    }
    const ghosts = 8 - cardNodes.filter((card) => !card.card.hidden).length;
    cards.querySelectorAll(".ghost").forEach((node) => node.remove());
    for (let i = 0; i < ghosts; i++) {
      const ghost = el("div", "ghost");
      ghost.textContent = "？";
      cards.append(ghost);
    }
    for (const [id, node] of charmButtons) {
      node.hidden = !(state.charms || []).includes(id);
      node.classList.toggle("is-on", state.armedCharm === id);
      node.disabled = !editing;
    }
    removeBtn.hidden = !(editing && state.selectedSlot != null && state.slots[state.selectedCenser]?.[state.selectedSlot]);
    undo.disabled = !state.canUndo || !editing;
    burn.disabled = !editing;
    pause.textContent = state.paused ? t("btn.resume") : t("btn.pause");
    speed.textContent = state.speed === 2 ? "▶ ×1" : "▶▶ ×2";
    panelL.hidden = shell.dataset.mode !== "pc" || onTitle || state.mode === "result";
    panelR.hidden = panelL.hidden;
    panelLTitle.textContent = t("band.next");
    panelLBody.textContent = state.coming || "";
    panelRTitle.textContent = state.selectedInc ? t(`incense.${state.selectedInc}.name`) : t("proto.prep");
    panelRBody.textContent = state.selectedInc ? t(`incense.${state.selectedInc}.desc`) : "";

    const sheetOpen = state.mode === "summary" || state.mode === "reward" || state.w4Open;
    for (const node of [lines, charms, hand, burnbar]) node.setAttribute("aria-hidden", sheetOpen ? "true" : "false");
    summary.hidden = state.mode !== "summary";
    reward.hidden = state.mode !== "reward";
    w4.hidden = !state.w4Open;
    if (state.mode === "summary" && state.battle) fillSummary(summary, state);
    if (state.mode === "reward" && state.offer) fillOffer(reward, state);
    if (state.w4Open) {
      w4Title.textContent = t("w4.title");
      w4Pic.replaceChildren(yokaiSvg("jinou", 72));
      w4p1.textContent = t("w4.p1");
      w4p2.textContent = t("w4.p2");
      w4Hollow.textContent = t("w4.hollow");
      w4Wait.textContent = t("w4.wait");
      w4Ok.textContent = t("w4.ok");
    }
    result.hidden = state.mode !== "result";
    if (state.mode === "result") fillResult(result, state);
    lockRow.hidden = !state.showDifficulty;
    locked.hidden = !state.showDifficulty || state.namiUnlocked;
    usuBtn.classList.toggle("is-on", state.difficulty === "usu");
    namiBtn.disabled = !state.namiUnlocked;
    namiBtn.classList.toggle("is-on", state.difficulty === "nami");
    namiBtn.replaceChildren();
    if (!state.namiUnlocked) namiBtn.append(lockSvg());
    namiBtn.append(document.createTextNode(`${state.namiUnlocked ? t("proto.diffNami") : t("proto.diffNami")} ${t("diff.nami.sub")}`));
    if (state.kiDrop && (state.mode === "burn" || state.mode === "replay")) {
      leakFly.hidden = false;
      leakFly.textContent = state.kiDrop;
    } else leakFly.hidden = true;
    overlay.hidden = !state.overlay;
    if (state.overlay === "codex") overlay.replaceChildren(codexPanel(state));
    else if (state.overlay === "settings") overlay.replaceChildren(settingsPanel(state));
    if (state.tutTarget) markTarget(state.tutTarget);
  }

  let framing = false;
  function layout() {
    if (framing) return;
    framing = true;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pc = w >= 900 && w / h >= 1.2;
    const rotateMode = !pc && w > h && h < 500;
    const s = pc ? Math.min(1.6, Math.max(1, h / 900)) : 1;
    const colW = pc ? 430 : w;
    const colH = pc ? h / s : h;
    const narrow = colW < 375;
    const wide = colW >= 415;
    const compact = colH < 760;
    const m = narrow ? 8 : wide ? 16 : 12;
    const emb = narrow ? 36 : 40;
    const link = narrow ? 10 : 12;
    let slot = Math.floor((colW - 2 * m - emb - 6 - 3 * link) / 4);
    slot = Math.min(80, Math.max(44, slot));
    if (compact) slot = Math.min(slot, 60);
    const lines = slot * 2 + 20;
    const ctrl = compact ? 52 : 56;
    const pad = compact ? 12 : 20;
    const cardh = compact ? 56 : 68;
    column.style.setProperty("--m", `${m}px`);
    column.style.setProperty("--hud", `${compact ? 48 : 52}px`);
    column.style.setProperty("--band", `${compact ? 44 : 48}px`);
    column.style.setProperty("--emb", `${emb}px`);
    column.style.setProperty("--link", `${link}px`);
    column.style.setProperty("--slot", `${slot}px`);
    column.style.setProperty("--lines", `${lines}px`);
    column.style.setProperty("--cardh", `${cardh}px`);
    column.style.setProperty("--hand", `${cardh * 2 + 8}px`);
    column.style.setProperty("--chip", `${compact ? 46 : 48}px`);
    column.style.setProperty("--ctrl", `${ctrl}px`);
    column.style.setProperty("--pad", `${pad}px`);
    column.style.setProperty("--light", `${narrow ? 84 : wide ? 100 : 92}px`);
    shell.style.setProperty("--s", String(s));
    shell.dataset.mode = rotateMode ? "rotate" : pc ? "pc" : "phone";
    const visual = pc ? 430 * s : w;
    const gap = Math.max(0, (w - visual) / 2);
    const panelW = Math.min(360, gap - 40);
    const showPanels = pc && gap >= 300 && panelW >= 160;
    panelL.style.display = showPanels ? "block" : "none";
    panelR.style.display = showPanels ? "block" : "none";
    panelL.style.width = `${panelW}px`;
    panelR.style.width = `${panelW}px`;
    panelL.style.left = "16px";
    panelR.style.right = "16px";
    framing = false;
    if (last) update(last);
  }

  onLanguage(labels);
  labels();
  new ResizeObserver(() => {
    layout();
    handlers.onFit?.();
  }).observe(shell);
  layout();
  return { canvas, hall, update, layout };
}

function fillSummary(node, state) {
  const battle = state.battle;
  const before = Math.max(0, battle.kiBefore);
  const after = Math.max(0, battle.ki);
  const key = `${getLanguage()}|${before}:${after}:${battle.leaks.length}:${state.summaryNext}`;
  if (node.dataset.key === key && node.childElementCount) return;
  node.dataset.key = key;
  node.replaceChildren();
  const title = el("h2");
  const leaked = battle.leaks.length;
  title.textContent = after <= 0 ? t("res.lose") : leaked ? t("sum.passed") : t("sum.cleared");
  const line = el("p");
  const purified = battle.events.filter((event) => event.type === "purify").length;
  const delta = before - after;
  line.textContent = `${t("proto.purified")} ${purified} · ${t("proto.leaked")} ${leaked} · ${before} → ${after}${delta ? `（−${delta}）` : ""}`;
  node.append(title, line);
  if (state.exampleNote) {
    const note = el("p");
    note.textContent = state.exampleNote;
    node.append(note);
  }
  if (state.orderNote) {
    const note = el("p");
    note.textContent = state.orderNote;
    node.append(note);
  }
  const row = el("div", "row");
  const replay = button("");
  replay.dataset.testid = "btn-replay";
  replay.textContent = t("sum.replay");
  replay.disabled = state.tutBeat === "s1";
  replay.addEventListener("click", () => state.onReplay());
  const next = button("primary");
  next.dataset.testid = "btn-next";
  next.textContent = state.summaryNext === "reward" ? t("sum.toReward") : t("sum.toResult");
  next.addEventListener("click", () => state.onAdvance());
  row.append(replay, next);
  node.append(row);
}

function fillOffer(node, state) {
  const key = `${getLanguage()}|${state.offer.ids.join("|")}|${state.picked}`;
  if (node.dataset.key === key && node.childElementCount) {
    node.querySelectorAll(".choice").forEach((card) => card.classList.toggle("is-on", card.dataset.id === state.picked));
    return;
  }
  node.dataset.key = key;
  node.replaceChildren();
  const title = el("h2");
  title.textContent = t("rew.title");
  const choices = el("div", "choices");
  state.offer.ids.forEach((id, index) => {
    const card = button("choice");
    card.dataset.testid = `reward-${index}`;
    card.dataset.id = id;
    const text = offerText(id, state.known);
    const name = el("b");
    const body = el("span");
    name.textContent = text.name;
    body.textContent = text.body;
    card.append(name, body);
    card.classList.toggle("is-on", id === state.picked);
    card.addEventListener("click", () => state.choose(index));
    choices.append(card);
  });
  const decide = button("primary");
  decide.dataset.testid = "btn-confirm";
  decide.textContent = t("rew.take");
  decide.addEventListener("click", () => state.confirm());
  node.append(title, choices, decide);
}

function fillResult(node, state) {
  node.dataset.testid = state.runResult === "win" ? "result-win" : "result-lose";
  node.replaceChildren();
  const seal = el("div", `seal-mark ${state.runResult === "win" ? "win" : "lose"}`);
  seal.textContent = getLanguage() === "en"
    ? (state.runResult === "win" ? "✓" : "×")
    : (state.runResult === "win" ? "祓" : "尽");
  const title = el("h2");
  title.textContent = state.runResult === "win" ? t("res.win") : t("res.lose");
  const tiles = el("div", "stat-row");
  for (const [label, value] of [
    [t("res.waves"), `${state.wave}/4`],
    [t("res.ki"), String(Math.max(0, state.kiShown))],
    [t("res.purified"), String(state.purified || 0)],
  ]) {
    const tile = el("div");
    const name = el("span");
    name.textContent = label;
    const num = el("b");
    num.textContent = value;
    tile.append(name, num);
    tiles.append(tile);
  }
  const reason = el("div", "reason-card");
  if (state.runResult === "lose") {
    const note = mainLoss(state.waveNotes);
    const id = note?.reason || "burnt";
    reason.append(yokaiSvg(note?.kind || "sumishizuku", 40));
    const copy = el("div");
    const why = el("b");
    why.textContent = t(`cause.${id}`);
    const fix = el("span");
    fix.textContent = t(`cause.${id}.fix`);
    copy.append(why, fix);
    reason.append(copy);
  } else reason.hidden = true;
  const waves = el("div", "wave-chips");
  for (const note of state.waveNotes || []) {
    const chip = el("span");
    if (note.delta > 0) chip.className = "hot";
    chip.textContent = `${"一二三四"[note.wave - 1] || note.wave}（−${note.delta}）`;
    waves.append(chip);
  }
  const stars = el("div", "stars");
  stars.dataset.testid = "result-stars";
  if (state.runResult === "win") {
    const n = state.stars || 1;
    const marks = el("div");
    marks.style.color = "#a63a24";
    marks.textContent = "★".repeat(n);
    const dim = el("span");
    dim.textContent = "★".repeat(3 - n);
    dim.style.color = "#BEB8AE";
    marks.append(dim);
    const cond = el("p", "star-line");
    const parts = [
      [1, t("res.star1")],
      [2, t("res.star2")],
      [3, t("res.star3")],
    ];
    for (const [need, label] of parts) {
      const bit = el("span", need <= n ? "on" : "off");
      bit.textContent = label;
      cond.append(bit, document.createTextNode(" "));
    }
    stars.append(marks, cond);
  }
  const nami = el("p", "sub");
  nami.textContent = state.justUnlockedNami ? t("res.namiUnlocked") : "";
  const again = button("primary");
  again.dataset.testid = "btn-again";
  again.textContent = t("res.again");
  again.addEventListener("click", () => state.onFresh());
  const row = el("div", "row");
  const same = button("");
  same.dataset.testid = "btn-retry-seed";
  same.textContent = t("res.sameSeed");
  same.addEventListener("click", () => state.onSame());
  const titleBtn = button("");
  titleBtn.dataset.testid = "btn-title";
  titleBtn.textContent = t("res.title");
  titleBtn.addEventListener("click", () => state.onTitle());
  row.append(same, titleBtn);
  const seed = el("p", "fiction");
  seed.textContent = `${t("proto.seed")} ${state.seedLabel}`;
  node.append(seal, title, tiles, stars, reason, waves, nami, again, row, seed);
}

function mainLoss(notes) {
  let best = null;
  for (const note of notes || []) {
    if (!note.delta) continue;
    if (!best || note.delta > best.delta || (note.delta === best.delta && note.wave >= best.wave)) best = note;
  }
  return best;
}

function yokaiSvg(kind, size) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  const body = {
    sumishizuku: '<ellipse cx="20" cy="22" rx="10" ry="13" fill="#2F4A6B"/><circle cx="16" cy="18" r="1.6" fill="#F7F4EC"/><circle cx="24" cy="18" r="1.6" fill="#F7F4EC"/>',
    maihogo: '<path d="M8 28 L20 8 L32 26 L24 24 L30 34 L18 28 Z" fill="#1E1C1A"/><path d="M15 16 L18 18 M23 13 L26 16" stroke="#F7F4EC" stroke-width="1.2"/>',
    shimobai: '<path d="M14 36 L16 16 Q20 6 24 16 L26 36 Z" fill="#1E1C1A"/><path d="M15 18 H18 M22 18 H25" stroke="#F7F4EC" stroke-width="1.2"/>',
    uroomote: '<ellipse cx="20" cy="20" rx="12" ry="14" fill="#1E1C1A"/><path d="M12 18 Q20 22 28 18" fill="none" stroke="#F7F4EC" stroke-width="1.2"/>',
    jinou: '<path d="M10 34 L12 16 Q20 4 28 16 L30 34 Z" fill="#1E1C1A"/><circle cx="20" cy="22" r="3" fill="#A63A24"/><path d="M14 16 H17 M23 16 H26" stroke="#F7F4EC" stroke-width="1.4"/>',
  };
  svg.innerHTML = body[kind] || body.sumishizuku;
  return svg;
}

function lockSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<rect x="5" y="11" width="14" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 11 V8 a4 4 0 0 1 8 0 V11" fill="none" stroke="currentColor" stroke-width="1.8"/>';
  return svg;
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
  const body = el("div", "body");
  const page = state.codexPage;
  if (!page || !page.rows.length) {
    const empty = el("p");
    empty.textContent = t("codex.empty");
    body.append(empty);
  } else {
    for (const row of page.rows) {
      const item = el("p");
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
  const close = button("");
  close.textContent = t("settings.close");
  close.addEventListener("click", () => state.closeOverlay());
  wrap.append(close);
  wrap.append(field(t("settings.lang"), [
    choice("日本語", state.settings.lang === "ja", () => state.setLang("ja")),
    choice("English", state.settings.lang === "en", () => state.setLang("en")),
  ]));
  wrap.append(field(t("settings.text"), [1, 1.25, 1.5].map((scale) =>
    choice(`${Math.round(scale * 100)}%`, state.settings.textScale === scale, () => state.setText(scale)),
  )));
  wrap.append(check(t("settings.motion"), state.settings.reducedMotion, (on) => state.setFlag("reducedMotion", on)));
  wrap.append(check(t("settings.numbers"), state.settings.damageNumbers, (on) => state.setFlag("damageNumbers", on)));
  wrap.append(check(t("settings.sound"), state.settings.sound, (on) => state.setFlag("sound", on)));
  const reset = button("");
  reset.textContent = t("settings.resetTutorial");
  reset.addEventListener("click", () => state.resetGuide());
  wrap.append(reset);
  const credits = el("p");
  credits.textContent = t("settings.credits");
  wrap.append(credits);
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
