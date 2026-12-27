// The data the /free-games page is built from. scripts/free-games/fetch.mjs writes it to
// src/generated/free-games.json before `vite build`; the page reads it at render time.

/**
 * A free game as the page shows it.
 * @typedef {Object} FreeGame
 * @property {string} id Unique and safe as a file name, e.g. "epic-my-time-at-sandrock".
 * @property {string} title
 * @property {string} store Display name of the store, e.g. "Epic Games".
 * @property {boolean} isStoreLink True when `url` is on the store itself, false for a giveaway site.
 * @property {string} url An https link where the game is claimed.
 * @property {string} [pageUrl] The game's own page, when it is claimed somewhere else.
 * @property {string | null} image Site path of the downloaded picture.
 * @property {string | null} worth The normal price, e.g. "$39.99".
 * @property {string | null} platforms The devices when not only a PC, e.g. "Android, iOS".
 * @property {string | null} startsAt ISO time it becomes free, for a game that isn't free yet.
 * @property {string | null} endsAt ISO time the offer ends.
 * @property {boolean} isEndDateOnly The source gives the last day, not a time.
 * @property {string | null} addedAt ISO time the offer was first listed.
 * @property {GameDetails} [details] What the stores say about the game itself.
 * @property {DlcKind} [kind] Only on DLC and in-game items.
 * @property {string | null} [baseGame] The game a DLC needs.
 */

/**
 * "discount" costs money at other times, "always-free" never does, "code" is a bonus or a key.
 * @typedef {"discount" | "always-free" | "code"} DlcKind
 */

/**
 * Null means no store said, which isn't the same as no.
 * @typedef {Object} GameDetails
 * @property {import("./tags.mjs").Tag[]} tags Strongest first.
 * @property {boolean | null} usesAi The developer disclosed generative AI.
 * @property {boolean | null} isMature Steam's mature content, or itch.io's content warning.
 * @property {number | null} positivePercent Share of positive Steam reviews.
 */

/**
 * A game read from a source, with its picture's address still remote.
 * @typedef {Omit<FreeGame, "image"> & { imageUrl: string | null }} FreeGameCandidate
 */

/**
 * @typedef {{ title: string, store: string, url: string, endsAt: string }} PastGame
 */

/**
 * @typedef {Object} FreeGamesData
 * @property {string} updatedAt ISO time of the build that read the stores.
 * @property {FreeGame[]} games Ending soonest first; games without an end date last.
 * @property {FreeGame[]} extras Free DLC and in-game items, in the same order as the games.
 * @property {PastGame[]} past Games that were free lately, latest end first.
 * @property {string[]} failedSources Sources this build couldn't read, e.g. ["Steam"].
 */

/** An https URL as a string, or null for anything else (javascript:, http:, garbage). */
export function httpsUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Lowercase letters and digits only: "My Time at Sandrock" and "my-time-at-sandrock" match. @param {string} title @returns {string} */
export function titleKey(title) {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/** A string usable as a file name and an HTML id. */
export function slugId(prefix, value) {
  const slug = String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug ? `${prefix}-${slug}` : "";
}

/** "$4.99" stays, anything that isn't a dollar price ("N/A", "0") becomes null. */
export function priceOrNull(value) {
  return typeof value === "string" && /^\$\d+(\.\d{2})?$/.test(value.trim())
    ? value.trim()
    : null;
}

/** ISO string of a parseable time, else null. */
export function isoOrNull(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}
