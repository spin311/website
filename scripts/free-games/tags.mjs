// The tags the page shows and filters by: Steam's ids and names for the ones that help a player
// choose. The stores' other tags ("Indie", "2D", "Singleplayer") fit nearly every game.
import { titleKey } from "./model.mjs";

/** @satisfies {readonly { key: string, steamId: number, name: string }[]} */
export const TAGS = /** @type {const} */ ([
  { key: "action", steamId: 19, name: "Action" },
  { key: "adventure", steamId: 21, name: "Adventure" },
  { key: "rpg", steamId: 122, name: "RPG" },
  { key: "strategy", steamId: 9, name: "Strategy" },
  { key: "simulation", steamId: 599, name: "Simulation" },
  { key: "casual", steamId: 597, name: "Casual" },
  { key: "puzzle", steamId: 1664, name: "Puzzle" },
  { key: "platformer", steamId: 1625, name: "Platformer" },
  { key: "shooter", steamId: 1774, name: "Shooter" },
  { key: "survival", steamId: 1662, name: "Survival" },
  { key: "horror", steamId: 1667, name: "Horror" },
  { key: "racing", steamId: 699, name: "Racing" },
  { key: "sports", steamId: 701, name: "Sports" },
  { key: "fighting", steamId: 1743, name: "Fighting" },
  { key: "arcade", steamId: 1773, name: "Arcade" },
  { key: "roguelike", steamId: 1716, name: "Roguelike" },
  { key: "metroidvania", steamId: 1628, name: "Metroidvania" },
  { key: "visualNovel", steamId: 3799, name: "Visual Novel" },
  { key: "pointClick", steamId: 1698, name: "Point & Click" },
  { key: "cardGame", steamId: 1666, name: "Card Game" },
  { key: "boardGame", steamId: 1770, name: "Board Game" },
  { key: "towerDefense", steamId: 1645, name: "Tower Defense" },
  { key: "cityBuilder", steamId: 4328, name: "City Builder" },
  { key: "management", steamId: 12472, name: "Management" },
  { key: "openWorld", steamId: 1695, name: "Open World" },
  { key: "sandbox", steamId: 3810, name: "Sandbox" },
  { key: "stealth", steamId: 1687, name: "Stealth" },
  { key: "hackAndSlash", steamId: 1646, name: "Hack and Slash" },
  { key: "bulletHell", steamId: 4885, name: "Bullet Hell" },
  { key: "turnBased", steamId: 1677, name: "Turn-Based" },
  { key: "storyRich", steamId: 1742, name: "Story Rich" },
  { key: "cozy", steamId: 97376, name: "Cozy" },
  { key: "pixelGraphics", steamId: 3964, name: "Pixel Graphics" },
  { key: "retro", steamId: 4004, name: "Retro" },
  { key: "anime", steamId: 4085, name: "Anime" },
  { key: "datingSim", steamId: 9551, name: "Dating Sim" },
  { key: "clicker", steamId: 379975, name: "Clicker" },
  { key: "rhythm", steamId: 1752, name: "Rhythm" },
  { key: "familyFriendly", steamId: 5350, name: "Family Friendly" },
  { key: "coOp", steamId: 1685, name: "Co-op" },
  { key: "multiplayer", steamId: 3859, name: "Multiplayer" },
  { key: "massivelyMultiplayer", steamId: 128, name: "Massively Multiplayer" },
  { key: "earlyAccess", steamId: 493, name: "Early Access" },
  { key: "vr", steamId: 21978, name: "VR" },
]);

/** @typedef {typeof TAGS[number]["key"]} Tag */

// What itch.io and IndieGala call them, as titleKey writes it.
/** @type {Record<string, Tag>} */
const OTHER_NAMES = {
  roleplaying: "rpg",
  interactivefiction: "storyRich",
  cardandboardgame: "boardGame",
  tacticalrpg: "rpg",
  jrpg: "rpg",
  topdownshooter: "shooter",
  turnbasedstrategy: "turnBased",
  turnbasedcombat: "turnBased",
  idler: "clicker",
  incremental: "clicker",
  psychologicalhorror: "horror",
  survivalhorror: "horror",
  pixelart: "pixelGraphics",
  localmultiplayer: "multiplayer",
  virtualreality: "vr",
  virtualrealityvr: "vr",
};

// A store lists its strongest tags first; the weak ones at the end are often jokes.
export const MOST_TAGS = 8;

/** @param {(Tag | undefined)[]} tags @returns {Tag[]} */
const strongest = (tags) =>
  [...new Set(tags.filter((tag) => tag !== undefined))].slice(0, MOST_TAGS);

/** @param {number[]} ids */
export function tagsFromSteam(ids) {
  return strongest(ids.map((id) => TAGS.find((tag) => tag.steamId === id)?.key));
}

/** @param {string[]} names */
export function tagsFromNames(names) {
  return strongest(
    names
      .map(titleKey)
      .map((name) => TAGS.find((tag) => titleKey(tag.name) === name)?.key ?? OTHER_NAMES[name]),
  );
}
