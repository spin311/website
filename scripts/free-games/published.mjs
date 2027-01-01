// A source that doesn't answer once would take all its games off the page until the next build, so
// its games stay as the last /free-games.json had them.
import { isOnStore } from "./gamerpower.mjs";
import { httpsUrl, isoOrNull } from "./model.mjs";

/** How each source's ids start. Epic isn't here: without its feed the build stops. */
const ID_PREFIXES = { Steam: "steam-", GOG: "gog-", GamerPower: "gp-" };

/** @param {any} entry @returns {import("./model.mjs").FreeGameCandidate | null} */
function toCandidate(entry) {
  const url = httpsUrl(entry?.url);
  if (!url || typeof entry.title !== "string" || typeof entry.store !== "string") return null;
  const pageUrl = httpsUrl(entry.pageUrl);
  return {
    id: entry.id,
    title: entry.title,
    store: entry.store,
    // Extras are published with their kind there instead
    isStoreLink: entry.type === "store" || (entry.type !== "giveaway" && isOnStore(entry.store, url)),
    url,
    ...(pageUrl ? { pageUrl } : {}),
    imageUrl: httpsUrl(entry.image),
    worth: entry.normalPrice ?? null,
    platforms: entry.devices ?? null,
    startsAt: isoOrNull(entry.startsAt),
    endsAt: isoOrNull(entry.endsAt),
    isEndDateOnly: entry.isEndDateOnly === true,
    addedAt: isoOrNull(entry.addedAt),
  };
}

/**
 * @param {string} source The source that couldn't be read, e.g. "GamerPower".
 * @param {any} entries The games or the extras of the last /free-games.json.
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function publishedFrom(source, entries, now) {
  const prefix = ID_PREFIXES[source];
  if (!prefix || !Array.isArray(entries)) return [];
  return entries
    .filter((entry) => typeof entry?.id === "string" && entry.id.startsWith(prefix))
    .map(toCandidate)
    .filter((game) => game !== null)
    .filter((game) => !game.endsAt || Date.parse(game.endsAt) > now);
}
