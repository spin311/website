// Cloudflare serves the files in build/ itself and calls this Worker only for a path without a
// file, and for its two hourly jobs: the free games check and the Discord posts.
import { createDiscord } from "../scripts/discord/api.mjs";
import { postNewGames } from "../scripts/discord/postNewGames.mjs";
import { checkForRebuild, fetchOk } from "../scripts/free-games/checkForRebuild.mjs";
import { EPIC_FEED_URL } from "../scripts/free-games/epic.mjs";
import { JSON_PATH, SITE_URL } from "../scripts/free-games/feeds.mjs";

// Matches wrangler.jsonc
const DISCORD_CRON = "20 * * * *";

/** One of this Worker's own files: until the domain points here, the live site is another host's. */
async function ownFile(env, path) {
  const response = await env.ASSETS.fetch(new URL(path, SITE_URL));
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
  return response;
}

const publishedList = async (env) => (await ownFile(env, JSON_PATH)).json();

async function rebuildWhenOutdated(env) {
  const hook = env.DEPLOY_HOOK_URL;
  if (!hook) throw new Error("The DEPLOY_HOOK_URL secret isn't set on the Worker");
  await checkForRebuild({
    readFeed: async () => (await fetchOk(EPIC_FEED_URL)).json(),
    readPublished: () => publishedList(env),
    requestBuild: () => fetchOk(hook, { method: "POST" }),
    now: Date.now(),
  });
}

async function postToDiscord(env) {
  const { DISCORD_BOT_TOKEN: token, DISCORD_CHANNEL_ID: channelId } = env;
  if (!token || !channelId) {
    console.log("discord: not set up, nothing posted");
    return;
  }
  const result = await postNewGames({
    list: await publishedList(env),
    store: env.DISCORD_POSTED,
    channelId,
    discord: createDiscord({ token, channelId }),
    readImage: async (url) => (await ownFile(env, new URL(url).pathname)).blob(),
    now: Date.now(),
  });
  console.log(`discord: posted ${result.posted}, published ${result.published}`);
}

export default {
  /** Answers with the "Page not found" page and a 404 (not_found_handling in wrangler.jsonc). */
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env) {
    await (controller.cron === DISCORD_CRON ? postToDiscord(env) : rebuildWhenOutdated(env));
  },
};
