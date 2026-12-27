// The build keeps no state, so the list of ended games lives in the published
// /free-games.json: each build reads the last one and adds what has ended since.
import { httpsUrl, isoOrNull, titleKey } from "./model.mjs";

const KEEP_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 60;

/** @param {any} entry @returns {import("./model.mjs").PastGame | null} */
function toPastGame(entry) {
  // Once the offer is over, the place it was claimed says nothing about the game
  const url = httpsUrl(entry?.pageUrl) ?? httpsUrl(entry?.url);
  const endsAt = isoOrNull(entry?.endsAt);
  if (!url || !endsAt || typeof entry.title !== "string" || typeof entry.store !== "string") {
    return null;
  }
  return { title: entry.title, store: entry.store, url, endsAt };
}

const gameKey = (game) => `${game.store}\n${titleKey(game.title)}`;

/**
 * @param {any} previous The last published /free-games.json, or null before the first one.
 * @param {{ title: string, store: string }[]} current
 * @param {number} now
 * @returns {import("./model.mjs").PastGame[]} Latest end first.
 */
export function recentlyEnded(previous, current, now) {
  const games = Array.isArray(previous?.games) ? previous.games : [];
  const earlier = Array.isArray(previous?.recentlyEnded) ? previous.recentlyEnded : [];
  const seen = new Set(current.map(gameKey));
  return [...games.filter((game) => game?.type === "store"), ...earlier]
    .map(toPastGame)
    .filter((game) => game !== null)
    .filter(({ endsAt }) => Date.parse(endsAt) <= now && now - Date.parse(endsAt) < KEEP_MS)
    .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))
    .filter((game) => {
      const isNew = !seen.has(gameKey(game));
      seen.add(gameKey(game));
      return isNew;
    })
    .slice(0, MAX_ENTRIES);
}
