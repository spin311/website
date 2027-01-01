// Cloudflare serves the files in build/ itself and calls this Worker for a path without a file, for
// /discord, and for its two hourly jobs: the free games check and Discord.
import { createCall, createDiscord } from "../scripts/discord/api.mjs";
import { MANAGE_WEBHOOKS, registerCommands, VIEW_CHANNEL } from "../scripts/discord/commands.mjs";
import { answerInteraction } from "../scripts/discord/interactions.mjs";
import { postNewGames } from "../scripts/discord/postNewGames.mjs";
import { checkForRebuild, fetchOk } from "../scripts/free-games/checkForRebuild.mjs";
import { EPIC_FEED_URL } from "../scripts/free-games/epic.mjs";
import { JSON_PATH, SITE_URL } from "../scripts/free-games/feeds.mjs";

// Matches wrangler.jsonc
const DISCORD_CRON = "20 * * * *";
// Cloudflare stops work 30 seconds after the answer, and a command makes a few calls in a row
const BOT_TIMEOUT_MS = 5000;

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

/** Without all four, commands would show up in servers and never answer. */
const isBotSetUp = (env) =>
  Boolean(
    env.DISCORD_PUBLIC_KEY &&
      env.DISCORD_APP_ID &&
      env.DISCORD_CHANNEL_ID &&
      env.DISCORD_BOT_TOKEN,
  );

async function registerBotCommands(env) {
  if (!isBotSetUp(env)) return;
  const { DISCORD_BOT_TOKEN: token, DISCORD_APP_ID: appId } = env;
  const isNew = await registerCommands({
    call: createCall({ token }),
    store: env.DISCORD_POSTED,
    appId,
  });
  if (isNew) console.log("discord: commands registered");
}

/** Neither job stops the other. */
async function runDiscordJobs(env) {
  const results = await Promise.allSettled([postToDiscord(env), registerBotCommands(env)]);
  const errors = results.filter((result) => result.status === "rejected");
  if (errors.length) throw new Error(errors.map(({ reason }) => reason.message).join("; "));
}

/** Where a short Discord address leads, or null while it isn't set up. */
function discordTarget(path, { DISCORD_INVITE_URL: invite, DISCORD_APP_ID: appId }) {
  if (path === "/discord") return invite || null;
  if (path !== "/discord/bot" || !appId) return null;
  const query = new URLSearchParams({
    client_id: appId,
    scope: "bot applications.commands",
    permissions: String(MANAGE_WEBHOOKS | VIEW_CHANNEL),
  });
  return `https://discord.com/oauth2/authorize?${query}`;
}

function answerBot(request, env, ctx) {
  return answerInteraction({
    request,
    publicKey: env.DISCORD_PUBLIC_KEY,
    appId: env.DISCORD_APP_ID,
    sourceId: env.DISCORD_CHANNEL_ID,
    call: createCall({ token: env.DISCORD_BOT_TOKEN, timeoutMs: BOT_TIMEOUT_MS }),
    readList: () => publishedList(env),
    waitUntil: (work) => ctx.waitUntil(work),
    now: Date.now(),
  });
}

export default {
  /**
   * Anything but the Discord addresses gets the "Page not found" page and a 404 (not_found_handling
   * in wrangler.jsonc).
   * @returns {Response | Promise<Response>}
   */
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/discord/interactions" && request.method === "POST" && isBotSetUp(env)) {
      return answerBot(request, env, ctx);
    }
    const target = discordTarget(pathname.replace(/\/$/, ""), env);
    // Temporary, so a new invite reaches everyone
    if (target) return Response.redirect(target, 302);
    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env) {
    await (controller.cron === DISCORD_CRON ? runDiscordJobs(env) : rebuildWhenOutdated(env));
  },
};
