// First-run steps from design §9. The host supplies the world; this file has no timers.

export function scriptedOffer(rewards, wave) {
  if (wave === 1) return rewards.tutorialScript[0].slice();
  if (wave === 2) return rewards.tutorialScript[1].slice();
  return null;
}

export function tutorialStep(ctx) {
  if (ctx.mode === "result" && ctx.justUnlockedNami && !ctx.dismissedT13) return "t13";
  if (!ctx.tutorial) return null;
  const { wave, mode } = ctx;
  if (wave === 1 && mode === "prep") return ctx.placed < 1 ? "t1" : "t2";
  if (wave === 1 && (mode === "burn" || mode === "replay")) {
    if (ctx.firstLight == null) return null;
    if (ctx.playT < ctx.firstLight + 2) return "t3";
    return null;
  }
  if (wave === 1 && mode === "summary") return "t4";
  if (wave === 2 && mode === "prep") {
    if (!ctx.jo && !ctx.skipT5) return "t5";
    if (ctx.now < ctx.t6until) return "t6";
    if (!ctx.charmOn) return "t7";
    return null;
  }
  if (wave === 2 && mode === "summary") return "t8";
  if (wave === 2 && mode === "reward") return "t9";
  if (wave === 3 && mode === "prep") {
    if (ctx.tookMachi && !ctx.machiOn) return "t10";
    if (ctx.tookKaeri && !ctx.kaeriOn) return "t10p";
    return null;
  }
  if (wave === 3 && (mode === "burn" || mode === "replay")) {
    if (ctx.yukiAt == null) return null;
    if (ctx.playT < ctx.yukiAt + 2) return "t11";
    return null;
  }
  if (wave === 4 && mode === "prep" && ctx.now < ctx.t12until) return "t12";
  return null;
}
