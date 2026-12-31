// Cloudflare serves the files in build/ itself and calls this Worker only for a path without a
// file, for the hourly free games check and for the weekly email.
import { checkForRebuild, fetchOk } from "../scripts/free-games/checkForRebuild.mjs";
import { EPIC_FEED_URL } from "../scripts/free-games/epic.mjs";
import { JSON_PATH, SITE_URL } from "../scripts/free-games/feeds.mjs";
import { runWeeklyEmail } from "../scripts/free-games/sendWeeklyEmail.mjs";

// Hourly on Thursday evening (UTC): Epic changes its games at 16:00 (15:00 in summer) and the page
// rebuilds after that. The first run with the new Epic game makes the email, and later runs find
// it by its name. The same text is in wrangler.jsonc. Not exported: a Worker's entry file may only
// export handlers.
const WEEKLY_EMAIL_CRON = "20 17-20 * * THU";

/** This Worker's own copy of the published list. */
async function readPublished(env) {
  const response = await env.ASSETS.fetch(new URL(JSON_PATH, SITE_URL));
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${JSON_PATH}`);
  return response.json();
}

async function sendWeeklyEmail(env) {
  const result = await runWeeklyEmail({
    readList: () => readPublished(env),
    apiKey: env.NEWSLETTER_RESEND_KEY,
    segmentId: env.NEWSLETTER_SEGMENT_ID,
    from: env.NEWSLETTER_FROM,
    replyTo: env.NEWSLETTER_REPLY_TO,
    // Anything but "send" leaves a draft in Resend to read and send by hand
    isSending: env.NEWSLETTER_MODE === "send",
    now: Date.now(),
  });
  console.log(`weekly email: ${result}`);
}

export default {
  /** Answers with the "Page not found" page and a 404 (not_found_handling in wrangler.jsonc). */
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env) {
    if (controller.cron === WEEKLY_EMAIL_CRON) {
      await sendWeeklyEmail(env);
      return;
    }
    const hook = env.DEPLOY_HOOK_URL;
    if (!hook) throw new Error("The DEPLOY_HOOK_URL secret isn't set on the Worker");
    await checkForRebuild({
      readFeed: async () => (await fetchOk(EPIC_FEED_URL)).json(),
      readPublished: () => readPublished(env),
      requestBuild: () => fetchOk(hook, { method: "POST" }),
      now: Date.now(),
    });
  },
};
