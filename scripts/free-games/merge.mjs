import { titleKey } from "./model.mjs";

/**
 * One list from all sources. A game listed by several keeps the first source's copy, so pass the
 * stores' own feeds before GamerPower; a later copy only fills in the normal price, which Epic's
 * feed gives as 0 for its free games. Ended games are dropped; the rest end soonest first, and
 * games without an end date follow in source order.
 * @param {import("./model.mjs").FreeGameCandidate[][]} sources
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function mergeGames(sources, now) {
  /** @type {Map<string, import("./model.mjs").FreeGameCandidate>} */
  const byTitle = new Map();
  for (const game of sources.flat()) {
    if (game.endsAt && Date.parse(game.endsAt) <= now) continue;
    const key = titleKey(game.title);
    const kept = byTitle.get(key);
    if (!kept) {
      byTitle.set(key, game);
    } else if (!kept.worth && game.worth) {
      byTitle.set(key, { ...kept, worth: game.worth });
    }
  }
  const endTime = (game) => (game.endsAt ? Date.parse(game.endsAt) : Infinity);
  // Array.prototype.sort is stable, which keeps source order among games without an end.
  return [...byTitle.values()].sort((a, b) => endTime(a) - endTime(b));
}
