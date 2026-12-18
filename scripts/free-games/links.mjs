import { isOnStore } from "./gamerpower.mjs";
import { httpsUrl } from "./model.mjs";

const TIMEOUT_MS = 10_000;

function isGamerPowerLink(url) {
  try {
    const { hostname } = new URL(url);
    return hostname === "gamerpower.com" || hostname.endsWith(".gamerpower.com");
  } catch {
    return false;
  }
}

/**
 * GamerPower's /open/ links answer with a redirect to the giveaway. Following it here lets the
 * page link the store directly and say so. Any failure keeps GamerPower's link.
 * @param {import("./model.mjs").FreeGameCandidate} game
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<import("./model.mjs").FreeGameCandidate>}
 */
export async function resolveGiveawayLink(game, fetchImpl = fetch) {
  if (!isGamerPowerLink(game.url)) return game;
  try {
    const response = await fetchImpl(game.url, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const location = response.status >= 300 && response.status < 400
      ? httpsUrl(response.headers.get("location"))
      : null;
    if (!location) return game;
    return { ...game, url: location, isStoreLink: isOnStore(game.store, location) };
  } catch {
    return game;
  }
}
