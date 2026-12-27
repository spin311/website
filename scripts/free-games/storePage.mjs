// itch.io and STOVE describe each game's offer in the page's structured data, so the list can
// check there that a game is still free, instead of trusting GamerPower's copy.
import { isOnStore } from "./gamerpower.mjs";
import { isoOrNull, priceOrNull } from "./model.mjs";

const READABLE_STORES = ["itch.io", "STOVE"];
const JSON_LD = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
const ITCH_ORIGINAL_PRICE = /class="[^"]*\boriginal_price">\s*([^<]+?)\s*</;

/** @param {import("./model.mjs").FreeGameCandidate} game */
export function hasReadablePage(game) {
  return READABLE_STORES.includes(game.store) && isOnStore(game.store, game.url);
}

/** @param {string} html */
function productOffer(html) {
  for (const [, json] of html.matchAll(JSON_LD)) {
    try {
      const data = JSON.parse(json);
      if (data?.["@type"] === "Product" && data.offers) return data.offers;
    } catch {
      // Another block on the page can still hold the offer.
    }
  }
  return null;
}

/**
 * The game with its store's own price and end, or null when the store charges for it.
 * @param {import("./model.mjs").FreeGameCandidate} game
 * @param {string} html
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate | null}
 */
export function applyStorePage(game, html, now) {
  const offer = productOffer(html);
  const price = Number.parseFloat(offer?.price);
  if (Number.isNaN(price)) return game;
  if (price > 0) return null;
  const endsAt = isoOrNull(offer.priceValidUntil);
  const isRunning = endsAt !== null && Date.parse(endsAt) > now;
  return {
    ...game,
    worth: priceOrNull(ITCH_ORIGINAL_PRICE.exec(html)?.[1]) ?? game.worth,
    ...(isRunning ? { endsAt, isEndDateOnly: false } : {}),
  };
}
