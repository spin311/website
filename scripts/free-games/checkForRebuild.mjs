import { parseEpic } from "./epic.mjs";
import { mergeGames } from "./merge.mjs";
import { needsRebuild } from "./rebuild.mjs";

const TIMEOUT_MS = 8_000;

/** @param {string} url @param {RequestInit} [options] */
export async function fetchOk(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  // A build hook's address is a secret, so only the host goes in the error
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
  return response;
}

/**
 * Compares Epic's feed with the published list and asks for a build only when something changed.
 * @param {{
 *   readFeed: () => Promise<any>,
 *   readPublished: () => Promise<any>,
 *   requestBuild: () => Promise<unknown>,
 *   now: number,
 * }} options
 * @returns {Promise<boolean>} Whether a build was asked for.
 */
export async function checkForRebuild({ readFeed, readPublished, requestBuild, now }) {
  const [feed, published] = await Promise.all([readFeed(), readPublished()]);
  // Merged as the build does, so two offers of one game count as one here too
  const epicIds = mergeGames([parseEpic(feed, now)], now)
    .filter((game) => Date.parse(game.startsAt ?? "") <= now)
    .map((game) => game.id);
  if (!needsRebuild(published, epicIds, now)) {
    console.log("free games: the published list is current");
    return false;
  }
  await requestBuild();
  console.log("free games: asked for a rebuild");
  return true;
}
