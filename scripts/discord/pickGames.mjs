import { titleKey } from "../free-games/model.mjs";

/** The stores whose games are posted. */
export const STORES = ["Epic Games", "Steam", "GOG"];
// Epic's placeholder before it reveals the game
const PLACEHOLDER = /^mystery game\b/i;

/**
 * The parts of a game in /free-games.json that a post needs (toPublicJson in feeds.mjs).
 * @typedef {Object} PublicGame
 * @property {string} id
 * @property {string} title
 * @property {string} store
 * @property {string} type "store", or "giveaway" for a key from another site.
 * @property {string} url
 * @property {string | null} image
 * @property {string | null} normalPrice
 * @property {string | null} devices
 * @property {string | null} addedAt
 * @property {string | null} startsAt
 * @property {string | null} endsAt
 * @property {boolean} isEndDateOnly
 * @property {boolean | null} isMature
 */

/** The same for every source, since a game's id changes when another source lists it. @param {PublicGame} game */
export function gameKey(game) {
  return `${game.store}:${titleKey(game.title)}`;
}

/**
 * The games anyone can claim now in a store, in the list's own order.
 * @param {any} list /free-games.json
 * @param {number} now
 * @returns {PublicGame[]}
 */
export function freeNow(list, now) {
  const updatedAt = Date.parse(list?.updatedAt);
  if (Number.isNaN(updatedAt) || !Array.isArray(list.games)) {
    throw new Error("The free games list isn't in the expected shape");
  }
  return list.games.filter(
    (game) =>
      game.type === "store" &&
      game.isMature !== true &&
      !PLACEHOLDER.test(game.title) &&
      // A list read before the start can still have the placeholder's details
      (!game.startsAt || Date.parse(game.startsAt) <= updatedAt) &&
      (!game.endsAt || Date.parse(game.endsAt) > now),
  );
}

/**
 * The games to post, the one listed first at the top.
 * @param {any} list /free-games.json
 * @param {number} now
 */
export function postableGames(list, now) {
  const addedAt = (game) => Date.parse(game.addedAt ?? "") || 0;
  return freeNow(list, now)
    .filter((game) => STORES.includes(game.store))
    .sort((a, b) => addedAt(a) - addedAt(b));
}
