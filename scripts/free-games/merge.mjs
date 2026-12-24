import { titleKey } from "./model.mjs";

/**
 * One list from all sources. A game two sources list for the same store keeps the first copy, so
 * pass the stores' own feeds before GamerPower; a later copy only fills in what the first lacks:
 * the normal price, the end and the date added. A game free on two stores stays once on each.
 * Ended games are dropped; the rest end soonest first, and games without an end date follow in
 * source order.
 * @param {import("./model.mjs").FreeGameCandidate[][]} sources
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function mergeGames(sources, now) {
  /** @type {Map<string, import("./model.mjs").FreeGameCandidate>} */
  const byStoreAndTitle = new Map();
  for (const game of sources.flat()) {
    if (game.endsAt && Date.parse(game.endsAt) <= now) continue;
    const key = `${game.store}\n${titleKey(game.title)}`;
    const kept = byStoreAndTitle.get(key);
    if (!kept) {
      byStoreAndTitle.set(key, game);
    } else {
      byStoreAndTitle.set(key, {
        ...kept,
        worth: kept.worth ?? game.worth,
        addedAt: kept.addedAt ?? game.addedAt,
        // A key giveaway's end says nothing about the store's own offer
        ...(kept.endsAt || !game.isStoreLink ? {} : { endsAt: game.endsAt, isEndDateOnly: game.isEndDateOnly }),
      });
    }
  }
  const endTime = (game) => (game.endsAt ? Date.parse(game.endsAt) : Infinity);
  // Array.prototype.sort is stable, which keeps source order among games without an end.
  return [...byStoreAndTitle.values()].sort((a, b) => endTime(a) - endTime(b));
}
