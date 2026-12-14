// Optional presentation hook. The default bus is silent.
// A later host may pass a player; it must never be required to play.

export function createAudioBus(player) {
  const play = typeof player === "function" ? player : () => {};
  return {
    enabled: typeof player === "function",
    play(event) {
      try {
        play(event);
      } catch {
        // Audio must not break the battle.
      }
    },
  };
}
