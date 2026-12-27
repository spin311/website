// Keeps /free-games current: every hour it compares Epic's feed with the published list and
// asks Netlify for a build only when something changed. GitHub's schedule started the same
// rebuild 3.5 to 7.5 hours late in December 2026.
import { EPIC_FEED_URL, parseEpic } from "../../scripts/free-games/epic.mjs";
import { JSON_PATH, SITE_URL } from "../../scripts/free-games/feeds.mjs";
import { mergeGames } from "../../scripts/free-games/merge.mjs";
import { needsRebuild } from "../../scripts/free-games/rebuild.mjs";

const TIMEOUT_MS = 8_000;

async function fetchOk(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
  return response;
}

export default async () => {
  const hook = process.env.FREE_GAMES_BUILD_HOOK;
  if (!hook) throw new Error("FREE_GAMES_BUILD_HOOK isn't set in Netlify's environment variables");
  const now = Date.now();
  const [feed, published] = await Promise.all(
    [EPIC_FEED_URL, `${SITE_URL}${JSON_PATH}`].map(async (url) => (await fetchOk(url)).json()),
  );
  // Merged as the build does, so two offers of one game count as one here too
  const epicIds = mergeGames([parseEpic(feed, now)], now)
    .filter((game) => Date.parse(game.startsAt ?? "") <= now)
    .map((game) => game.id);
  if (!needsRebuild(published, epicIds, now)) {
    console.log("free games: the published list is current");
    return;
  }
  await fetchOk(`${hook}?trigger_title=Free+games+update`, { method: "POST", body: "{}" });
  console.log("free games: asked for a rebuild");
};

// Five past the hour: Epic changes its games on the hour.
export const config = { schedule: "5 * * * *" };
