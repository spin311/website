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
 * The game's normal price in its own store, else on Steam, else null.
 * @param {{ title: string, store: string }} game
 * @param {unknown} deals
 * @returns {string | null}
 */
export function normalPrice(game, deals) {
  if (!Array.isArray(deals)) return null;
  const priceIn = (storeId) => {
    const deal = deals.find(
      (candidate) =>
        candidate?.storeID === storeId &&
        typeof candidate.title === "string" &&
        titleKey(candidate.title) === titleKey(game.title),
    );
    return Number.parseFloat(deal?.normalPrice) > 0 ? priceOrNull(`$${deal.normalPrice}`) : null;
  };
  return priceIn(STORE_IDS[game.store]) ?? priceIn(STEAM_ID);
}
