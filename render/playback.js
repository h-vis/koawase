// Visual playback of a finished wave. Slow bands follow the same band test as the sim.

const MOVE_DEN = 100000;

// Playback only. The combat sim does not read msPerKoku.
export function advancePlayback(clock, frameDtMs) {
  let frameDt = frameDtMs;
  let focusClamp = clock.focusClamp;
  if (focusClamp) {
    frameDt = Math.min(100, frameDt);
    focusClamp = false;
  }
  let playAcc = clock.playAcc + frameDt * clock.speed;
  const step = clock.msPerKoku / 10;
  const maxTick = Math.round(clock.battleT * 10);
  let playTick = clock.playTick;
  while (playAcc >= step && playTick < maxTick) {
    playTick += 1;
    playAcc -= step;
  }
  const frac = playTick < maxTick ? Math.min(1, playAcc / step) : 0;
  let playT = Math.min(clock.battleT, (playTick + frac) / 10);
  let done = false;
  if (playTick >= maxTick) {
    playT = clock.battleT;
    playAcc = 0;
    done = true;
  }
  return { playTick, playAcc, playT, focusClamp, done };
}

export function walkActor(actor, intervals) {
  const endTick = Math.floor(actor.until * 10 + 1e-9);
  const start = Math.round(actor.spawnT * 10);
  let y = 0;
  let acc = 0;
  let stun = 0;
  const stuns = actor.stuns.slice().sort((a, b) => a.tick - b.tick);
  let stunIndex = 0;
  for (let tick = start; tick < endTick; tick++) {
    while (stunIndex < stuns.length && stuns[stunIndex].tick <= tick) {
      stun = Math.max(stun, stuns[stunIndex].left);
      stunIndex += 1;
    }
    if (stun > 0) {
      stun -= 10;
      continue;
    }
    let slowPct = 100;
    if (!actor.fly) {
      for (const band of intervals) {
        if (!band.slowPct || tick < band.start || tick >= band.end) continue;
        if (Math.abs(y - band.y) <= band.half) slowPct = Math.min(slowPct, 100 - band.slowPct);
      }
    }
    acc += actor.spd100 * actor.spdMul * slowPct;
    y += Math.floor(acc / MOVE_DEN);
    acc %= MOVE_DEN;
  }
  return y > 10000 ? 100 : y / 100;
}

export function slowIntervals(events, placed, incenseTable, censerY, widen) {
  const open = new Map();
  const spans = [];
  for (const event of events) {
    if (event.type === "light") {
      const slot = placed[event.censer]?.[event.slot];
      const def = slot && incenseTable[slot.inc];
      if (!def) continue;
      open.set(`${event.censer}:${event.slot}`, {
        start: event.tick,
        y: censerY[event.censer] * 100,
        half: (def.half + widen) * 100,
        slowPct: def.slowPct || 0,
      });
    } else if (event.type === "burnout") {
      const key = `${event.censer}:${event.slot}`;
      const band = open.get(key);
      if (!band) continue;
      spans.push({ ...band, end: event.tick });
      open.delete(key);
    }
  }
  for (const band of open.values()) spans.push({ ...band, end: 1e9 });
  return spans;
}
