// CheapShark's public API gives each store's normal price. GamerPower's "worth" isn't used: on
// 24 Dec 2026 it said $6.99 for a game itch.io sells for $1.00.
import { priceOrNull, titleKey } from "./model.mjs";

const STEAM_ID = "1";
const STORE_IDS = { Steam: STEAM_ID, GOG: "7", "Epic Games": "25", IndieGala: "30" };

/** @param {string} title */
export function dealsUrl(title) {
  const query = new URLSearchParams({ title, exact: "1" });
  return `https://www.cheapshark.com/api/1.0/deals?${query}`;
}

/**
 * The published list's price, for a game whose lookup failed: without one it would sort last.
 * @param {{ id: string }} game @param {any} published The last /free-games.json.
 */
export function publishedPrice(game, published) {
  const games = Array.isArray(published?.games) ? published.games : [];
  return priceOrNull(games.find((known) => known?.id === game.id)?.normalPrice);
}

/** @param {{ title: string }} game @param {unknown} deals */
function dealsOf(game, deals) {
  if (!Array.isArray(deals)) return [];
  return deals.filter(
    (deal) => typeof deal?.title === "string" && titleKey(deal.title) === titleKey(game.title),
  );
}

/** The game's Steam app id from its deals, or null when two games share the title. */
export function steamAppId(game, deals) {
  const ids = dealsOf(game, deals).map((deal) => Number(deal.steamAppID)).filter((id) => id > 0);
  return new Set(ids).size === 1 ? ids[0] : null;
}

/**
 * The game's normal price in its own store, else on Steam, else null.
 * @param {{ title: string, store: string }} game
 * @param {unknown} deals
 * @returns {string | null}
 */
export function normalPrice(game, deals) {
  const priceIn = (storeId) => {
    const deal = dealsOf(game, deals).find((candidate) => candidate.storeID === storeId);
    return Number.parseFloat(deal?.normalPrice) > 0 ? priceOrNull(`$${deal.normalPrice}`) : null;
  };
  return priceIn(STORE_IDS[game.store]) ?? priceIn(STEAM_ID);
}
