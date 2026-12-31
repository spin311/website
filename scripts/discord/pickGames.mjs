import { titleKey } from "../free-games/model.mjs";

const STORES = ["Epic Games", "Steam", "GOG"];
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
 * The games to post, the one listed first at the top.
 * @param {any} list /free-games.json
 * @param {number} now
 * @returns {PublicGame[]}
 */
export function postableGames(list, now) {
  const updatedAt = Date.parse(list?.updatedAt);
  if (Number.isNaN(updatedAt) || !Array.isArray(list.games)) {
    throw new Error("The free games list isn't in the expected shape");
  }
  const addedAt = (game) => Date.parse(game.addedAt ?? "") || 0;
  return list.games
    .filter(
      (game) =>
        STORES.includes(game.store) &&
        game.type === "store" &&
        game.isMature !== true &&
        !PLACEHOLDER.test(game.title) &&
        // A list read before the start can still have the placeholder's details
        (!game.startsAt || Date.parse(game.startsAt) <= updatedAt) &&
        (!game.endsAt || Date.parse(game.endsAt) > now),
    )
    .sort((a, b) => addedAt(a) - addedAt(b));
}
