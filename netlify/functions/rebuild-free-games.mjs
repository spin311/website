// Keeps /free-games current on Netlify; worker/index.mjs does the same on Cloudflare. GitHub's
// schedule started the same rebuild 3.5 to 7.5 hours late in December 2026.
import { checkForRebuild, fetchOk } from "../../scripts/free-games/checkForRebuild.mjs";
import { EPIC_FEED_URL } from "../../scripts/free-games/epic.mjs";
import { JSON_PATH, SITE_URL } from "../../scripts/free-games/feeds.mjs";

const readJson = async (url) => (await fetchOk(url)).json();

export default async () => {
  const hook = process.env.FREE_GAMES_BUILD_HOOK;
  if (!hook) throw new Error("FREE_GAMES_BUILD_HOOK isn't set in Netlify's environment variables");
  await checkForRebuild({
    readFeed: () => readJson(EPIC_FEED_URL),
    readPublished: () => readJson(`${SITE_URL}${JSON_PATH}`),
    requestBuild: () =>
      fetchOk(`${hook}?trigger_title=Free+games+update`, { method: "POST", body: "{}" }),
    now: Date.now(),
  });
};

// Five past the hour: Epic changes its games on the hour.
export const config = { schedule: "5 * * * *" };
