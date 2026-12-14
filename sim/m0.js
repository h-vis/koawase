// M0 burn sim. Integer ticks, matching tools/reference-sim/sim.py.
// Time is a tick counter. HP and position are ×100. Multipliers are percents.
// Burn and stun remaining are koku ×100. No entropy, DOM, or timers.

const TICKS = 10;
const SCALE = 100;
const MOVE_DEN = TICKS * SCALE * SCALE;

export function compileCatalog(raw) {
  const scale = raw.waves.timeScale ?? 1;
  return {
    rules: raw.rules,
    incense: mapIncense(raw.incense),
    residue: raw.residue,
    charms: raw.charms,
    yokai: mapYokai(raw.yokai),
    rewards: raw.rewards,
    corridor: raw.waves.corridor,
    difficulty: raw.waves.difficulty,
    waves: raw.waves.waves.map((wave) => expandSpawns(wave, scale)),
  };
}

export function loadCatalogFromJson(files) {
  return compileCatalog({
    rules: files.rules,
    incense: files.incense,
    residue: files.residue,
    charms: files.charms,
    yokai: files.yokai,
    rewards: files.rewards,
    waves: files.waves,
  });
}

function mapIncense(table) {
  const out = {};
  for (const [id, item] of Object.entries(table)) {
    out[id] = {
      ...item,
      slowPct: item.slow == null ? 0 : Math.round(item.slow * 100),
      stun100: item.stun == null ? 0 : Math.round(item.stun * SCALE),
    };
  }
  return out;
}

function mapYokai(table) {
  const out = {};
  for (const [id, item] of Object.entries(table)) {
    const mul = {};
    for (const [sei, value] of Object.entries(item.resist || {})) mul[sei] = Math.round(value * 100);
    const phase = item.phases && item.phases[0];
    let phase2 = null;
    if (phase) {
      const phaseMul = {};
      for (const [sei, value] of Object.entries(phase.resist || {})) phaseMul[sei] = Math.round(value * 100);
      phase2 = { mul: phaseMul, spdMul: Math.round(phase.speedMult * 100) };
    }
    out[id] = {
      ...item,
      spd100: Math.round(item.speed * SCALE),
      mul,
      phase2,
      fly: item.flags?.includes("fly") || false,
      shoka: item.flags?.includes("douse") || false,
      boss: item.flags?.includes("boss") || false,
    };
  }
  return out;
}

function expandSpawns(wave, timeScale) {
  const spawns = [];
  let order = 0;
  for (const group of wave.spawns) {
    const count = group.count ?? 1;
    const gap = group.gap ?? 0;
    for (let i = 0; i < count; i++) {
      spawns.push({
        tick: Math.round((group.at + i * gap) * timeScale * TICKS),
        yokai: group.yokai,
        order,
      });
      order += 1;
    }
  }
  spawns.sort((a, b) => a.tick - b.tick || a.order - b.order);
  return spawns;
}

export function round1(x) {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;
  if (diff > 0.5 + 1e-10) return (floor + 1) / 10;
  if (diff < 0.5 - 1e-10) return floor / 10;
  return (floor % 2 === 0 ? floor : floor + 1) / 10;
}

export function applyToolPickup(ki, toolId, catalog) {
  if (toolId === "tool_mamorizuna") return ki + catalog.rules.tools.mamorizunaKi;
  return ki;
}

function resistPct(foe, seis) {
  let best = null;
  for (const sei of seis) {
    const value = foe.mul[sei];
    const pct = value === undefined ? 100 : value;
    if (best === null || pct > best) best = pct;
  }
  return best === null ? 100 : best;
}

function dmgTick(dps, powerPct, resist) {
  return Math.floor((dps * SCALE * powerPct * resist) / (TICKS * SCALE * SCALE));
}

function dmgBurst(burst, powerPct, resist) {
  return Math.floor((burst * SCALE * powerPct * resist) / (SCALE * SCALE));
}

function pairIn(pairs, a, b) {
  return pairs.some((pair) => pair[0] === a && pair[1] === b);
}

export function runWave(catalog, input) {
  const wave = catalog.waves[input.wave - 1];
  const tools = new Set(input.tools || []);
  const hpPct = Math.round((input.hpMul ?? 1) * 100);
  const widen = tools.has("tool_hiroguchi") ? catalog.rules.tools.hiroguchiHalfAdd : 0;
  const igniteHalf = catalog.corridor.igniteHalf * SCALE;
  const length = catalog.corridor.length * SCALE;
  const events = [];
  const leaks = [];
  let ki = input.ki;
  let tick = 0;
  let si = 0;
  let uid = 0;
  const foes = [];
  const stats = {};

  const censers = input.censers.map((slots, ci) => ({
    y: catalog.corridor.censers[ci].y * SCALE,
    slots,
    idx: -1,
    state: "advance",
    cur: null,
    rem: 0,
    prev: null,
    returned: new Set(),
    lit: catalog.rules.ignite === "waveStart",
    firstLit: false,
  }));

  const total = wave.length;
  let done = 0;

  function koku() {
    return tick / TICKS;
  }

  function inBand(c, half) {
    const span = (half + widen) * SCALE;
    const found = [];
    for (const foe of foes) {
      if (foe.hp > 0 && Math.abs(foe.y - c.y) <= span) found.push(foe);
    }
    return found;
  }

  function hit(foe, amount, st, meta) {
    foe.hp -= amount;
    st.dmg = (st.dmg || 0) + amount;
    events.push({
      t: koku(),
      tick,
      type: "damage",
      censer: meta.censer,
      slot: meta.slot,
      uid: foe.uid,
      amount,
    });
    if (foe.boss && !foe.p2 && foe.phase2 && foe.hp <= Math.floor(foe.maxhp / 2)) {
      foe.p2 = true;
      foe.mul = { ...foe.phase2.mul };
      foe.spdMul = foe.phase2.spdMul;
      events.push({ t: koku(), tick, type: "phase", uid: foe.uid, phase: 1 });
    }
  }

  function targetsOf(inc, band) {
    if (inc.target.type === "all") return band;
    return band.slice().sort((a, b) => b.y - a.y || a.uid - b.uid).slice(0, inc.target.n || 1);
  }

  function burstOkoshi(c, inc, band, ci) {
    const tg = targetsOf(inc, band);
    if (tg.length === 0) c.cur.st.miss = (c.cur.st.miss || 0) + 1;
    events.push({
      t: koku(),
      tick,
      type: "burst",
      censer: ci,
      slot: c.idx,
      targets: tg.map((foe) => foe.uid),
      miss: tg.length === 0,
    });
    for (const foe of tg) {
      const resist = resistPct(foe, c.cur.seis);
      hit(foe, dmgBurst(inc.burst, c.cur.pw, resist), c.cur.st, { censer: ci, slot: c.idx });
      if (inc.stun100) {
        const st = foe.boss ? Math.floor(inc.stun100 / 2) : inc.stun100;
        foe.stun = Math.max(foe.stun, st);
      }
    }
  }

  function applyResidue(c, inc) {
    let pw = 100;
    const seis = [inc.sei];
    let hoka = !!inc.hoka;
    let prev = c.prev;
    let virtual = false;
    if (prev == null && tools.has("tool_tsugibi") && !c.firstLit) {
      prev = "virtual_oki_fuse";
      virtual = true;
    }
    let residue = null;
    let fukusei = null;
    if (prev) {
      const pi =
        prev === "virtual_oki_fuse"
          ? { sei: "oki", kind: "fuse", passHoka: false }
          : catalog.incense[prev];
      if (pairIn(catalog.residue.jo, pi.sei, inc.sei)) {
        pw = pi.kind === "watashi" ? 200 : 150;
        residue = "jo";
      }
      if (pairIn(catalog.residue.shoku, pi.sei, inc.sei)) {
        pw = 50;
        residue = "shoku";
      }
      if (pi.kind === "watashi" && catalog.residue.watashiGivesFukusei) {
        if (!seis.includes(pi.sei)) seis.push(pi.sei);
        fukusei = pi.sei;
        if (pi.passHoka) hoka = true;
      }
    }
    if (virtual) hoka = true;
    return { pw, seis, hoka, residue, fukusei };
  }

  function igniteRem(inc) {
    let rem = inc.burn * SCALE;
    if (inc.kind === "fuse" && tools.has("tool_nagashin")) rem += SCALE;
    return rem;
  }

  function light(ci, c, slot, inc, charm, band) {
    const rolled = applyResidue(c, inc);
    c.firstLit = true;
    const st = {};
    const key = `${ci}:${c.idx}:${slot.inc}`;
    stats[key] = st;
    c.cur = {
      inc,
      id: slot.inc,
      pw: rolled.pw,
      seis: rolled.seis,
      hoka: rolled.hoka,
      charm,
      st,
    };
    c.rem = igniteRem(inc);
    c.state = "burn";
    events.push({
      t: koku(),
      tick,
      type: "light",
      censer: ci,
      slot: c.idx,
      mult: rolled.pw,
      residue: rolled.residue || undefined,
      fukusei: rolled.fukusei || undefined,
      hoka: rolled.hoka,
      prev: c.prev || undefined,
      present: band.map((foe) => foe.uid),
    });
    if (inc.kind === "okoshi") burstOkoshi(c, inc, band, ci);
  }

  while (true) {
    while (si < wave.length && wave[si].tick <= tick) {
      const kind = wave[si].yokai;
      const spec = catalog.yokai[kind];
      const hp = Math.floor((spec.hp * SCALE * hpPct) / 100);
      const foe = {
        uid,
        kind,
        y: 0,
        hp,
        maxhp: hp,
        spd100: spec.spd100,
        spdMul: 100,
        ki: spec.ki,
        mul: { ...spec.mul },
        fly: spec.fly,
        shoka: spec.shoka,
        boss: spec.boss,
        phase2: spec.phase2,
        p2: false,
        stun: 0,
        moveAcc: 0,
        weight: spec.weight,
      };
      foes.push(foe);
      events.push({ t: koku(), tick, type: "spawn", uid, yokai: kind });
      uid += 1;
      si += 1;
    }

    for (let ci = 0; ci < censers.length; ci++) {
      const c = censers[ci];
      if (!c.lit) {
        const entered = foes.some((foe) => foe.hp > 0 && Math.abs(foe.y - c.y) <= igniteHalf);
        if (!entered) continue;
        c.lit = true;
        events.push({ t: koku(), tick, type: "ignite_censer", censer: ci });
      }
      let guard = 0;
      while (c.state === "advance" && guard < 10) {
        guard += 1;
        c.idx += 1;
        if (c.idx >= 4) {
          c.state = "out";
          break;
        }
        if (!c.slots[c.idx]) continue;
        c.state = "wait";
      }
      if (c.state === "wait") {
        const slot = c.slots[c.idx];
        const inc = catalog.incense[slot.inc];
        const charm = slot.charm || null;
        const band = inBand(c, inc.half);
        const weight = band.reduce((sum, foe) => sum + foe.weight, 0);
        const ok =
          charm == null ||
          charm === "kaeri" ||
          (charm === "iri" && weight >= 1) ||
          (charm === "machi" && weight >= 2);
        if (!ok) {
          const need = charm === "machi" ? 2 : 1;
          events.push({ t: koku(), tick, type: "wait", censer: ci, slot: c.idx, charm, have: weight, need });
        } else {
          light(ci, c, slot, inc, charm, band);
        }
      }
      if (c.state === "burn") {
        const cur = c.cur;
        const inc = cur.inc;
        const band = inBand(c, inc.half);
        if (inc.dps) {
          for (const foe of targetsOf(inc, band)) {
            const resist = resistPct(foe, cur.seis);
            hit(foe, dmgTick(inc.dps, cur.pw, resist), cur.st, { censer: ci, slot: c.idx });
          }
        }
        const shokaFoe = band.some((foe) => foe.shoka);
        if (shokaFoe && cur.hoka && !cur.st.guarded) {
          cur.st.guarded = true;
          events.push({ t: koku(), tick, type: "guard", censer: ci, slot: c.idx });
        }
        const shoka = shokaFoe && !cur.hoka;
        c.rem -= shoka ? 20 : 10;
        if (c.rem <= 0) {
          if (cur.charm === "kaeri" && !c.returned.has(c.idx) && inBand(c, inc.half).length > 0) {
            c.returned.add(c.idx);
            c.rem = igniteRem(inc);
            const again = inBand(c, inc.half);
            events.push({
              t: koku(),
              tick,
              type: "return",
              censer: ci,
              slot: c.idx,
              present: again.map((foe) => foe.uid),
            });
            if (inc.kind === "okoshi") burstOkoshi(c, inc, inBand(c, inc.half), ci);
          } else {
            events.push({ t: koku(), tick, type: "burnout", censer: ci, slot: c.idx });
            c.prev = cur.id;
            c.state = "advance";
          }
        }
      }
    }

    for (const foe of foes) {
      if (foe.hp <= 0) continue;
      if (foe.stun > 0) {
        foe.stun -= 10;
        continue;
      }
      let slowPct = 100;
      if (!foe.fly) {
        for (const c of censers) {
          if (c.state === "burn" && c.cur.inc.slowPct) {
            if (Math.abs(foe.y - c.y) <= (c.cur.inc.half + widen) * SCALE) {
              slowPct = 100 - c.cur.inc.slowPct;
              break;
            }
          }
        }
      }
      foe.moveAcc += foe.spd100 * foe.spdMul * slowPct;
      foe.y += Math.floor(foe.moveAcc / MOVE_DEN);
      foe.moveAcc %= MOVE_DEN;
    }

    for (const foe of foes.slice()) {
      if (foe.hp <= 0) {
        foes.splice(foes.indexOf(foe), 1);
        done += 1;
        events.push({ t: koku(), tick, type: "purify", uid: foe.uid });
      } else if (foe.y >= length) {
        foes.splice(foes.indexOf(foe), 1);
        done += 1;
        ki -= foe.ki;
        leaks.push({ t: koku(), kind: foe.kind, ki: foe.ki });
        events.push({ t: koku(), tick, type: "reach", uid: foe.uid, ki: foe.ki });
      }
    }

    tick += 1;
    const tKoku = tick / TICKS;
    if (ki <= 0) {
      events.push({ t: tKoku, tick, type: "end", result: "lose", ki });
      return { result: "lose", t: tKoku, ki, leaks, events };
    }
    if (done >= total) {
      markUnfired(censers, events, tKoku, tick);
      events.push({ t: tKoku, tick, type: "end", result: "clear", ki });
      return { result: "clear", t: tKoku, ki, leaks, events };
    }
    if (tick > catalog.rules.maxKoku * TICKS) {
      events.push({ t: tKoku, tick, type: "end", result: "timeout", ki });
      return { result: "timeout", t: tKoku, ki, leaks, events };
    }
  }
}

function markUnfired(censers, events, t, tick) {
  for (let ci = 0; ci < censers.length; ci++) {
    const c = censers[ci];
    if (c.state !== "wait") continue;
    const slot = c.slots[c.idx];
    if (slot && slot.charm) {
      events.push({ t, tick, type: "unfired", censer: ci, slot: c.idx, charm: slot.charm });
    }
  }
}

export function runCampaign(catalog, builds, ki, hpMul) {
  const waves = [];
  let current = ki;
  for (let i = 0; i < builds.length; i++) {
    const result = runWave(catalog, { wave: i + 1, censers: builds[i], ki: current, hpMul });
    waves.push({
      wave: i + 1,
      result: result.result,
      ki: result.ki,
      t: result.t,
      leaks: result.leaks.map((leak) => leak.kind),
    });
    if (result.result !== "clear") break;
    current = result.ki;
  }
  return waves;
}
