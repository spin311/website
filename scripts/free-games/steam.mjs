// Steam's store search for games discounted to free, the same search Free Game Claimer reads.
import { parse } from "node-html-parser";

import { httpsUrl, priceOrNull, slugId } from "./model.mjs";

export const STEAM_SEARCH_URL =
  "https://store.steampowered.com/search/?sort_by=Price_ASC&maxprice=free&category1=998&specials=1&ndl=1&cc=us&l=english";

/** A result's link carries a position token (?snr=...). */
function withoutQuery(url) {
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}`;
}

/**
 * Games whose price is 0 after a 100% discount. The search also returns paid games (seen on
 * 18 Dec 2026: an 80% off base game whose DLC was free), so each row's own price decides.
 * @param {string} html
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function parseSteam(html) {
  const container = parse(html).querySelector("#search_result_container");
  if (!container) throw new Error("Steam's search page has no result list");
  const rows = container.querySelectorAll("a.search_result_row");
  if (rows.length > 0 && !rows.some((row) => row.querySelector("[data-discount]"))) {
    throw new Error("Steam's search results carry no prices");
  }
  /** @type {import("./model.mjs").FreeGameCandidate[]} */
  const games = [];
  for (const row of rows) {
    const discount = row.querySelector(".search_discount_block");
    const isFree =
      discount?.getAttribute("data-discount") === "100" &&
      discount?.getAttribute("data-price-final") === "0";
    const appId = row.getAttribute("data-ds-appid") ?? "";
    const link = httpsUrl(row.getAttribute("href"));
    const title = row.querySelector(".title")?.text.trim() ?? "";
    // Bundles and packages have no single app id.
    if (!isFree || !/^\d+$/.test(appId) || !link || !title) continue;
    const capsule = httpsUrl(row.querySelector("img")?.getAttribute("src"));
    games.push({
      id: slugId("steam", appId),
      title,
      store: "Steam",
      isStoreLink: true,
      url: withoutQuery(link),
      // The row's 120x45 capsule; the header picture at the same path is 460x215.
      imageUrl: capsule ? withoutQuery(capsule).replace(/capsule_sm_120\.jpg$/, "header.jpg") : null,
      worth: priceOrNull(row.querySelector(".discount_original_price")?.text),
      platforms: null,
      startsAt: null,
      endsAt: null,
      isEndDateOnly: false,
      addedAt: null,
    });
  }
  return games;
}
