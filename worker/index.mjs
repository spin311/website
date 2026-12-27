// Cloudflare serves the files in build/ itself and calls this Worker only for a path without a
// file, and for the hourly free games check.
import { checkForRebuild, fetchOk } from "../scripts/free-games/checkForRebuild.mjs";
import { EPIC_FEED_URL } from "../scripts/free-games/epic.mjs";
import { JSON_PATH, SITE_URL } from "../scripts/free-games/feeds.mjs";

export default {
  /** Answers with the "Page not found" page and a 404 (not_found_handling in wrangler.jsonc). */
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller, env) {
    const hook = env.DEPLOY_HOOK_URL;
    if (!hook) throw new Error("The DEPLOY_HOOK_URL secret isn't set on the Worker");
    await checkForRebuild({
      readFeed: async () => (await fetchOk(EPIC_FEED_URL)).json(),
      // This Worker's own copy: until the domain points here, the live site is another host's
      readPublished: async () => {
        const response = await env.ASSETS.fetch(new URL(JSON_PATH, SITE_URL));
        if (!response.ok) throw new Error(`HTTP ${response.status} for ${JSON_PATH}`);
        return response.json();
      },
      requestBuild: () => fetchOk(hook, { method: "POST" }),
      now: Date.now(),
    });
  },
};
