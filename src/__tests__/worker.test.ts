import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import worker from "../../worker/index.mjs";

describe("the Worker's hourly jobs", () => {
  it("does nothing for Discord until the token and channel are set", async () => {
    const ASSETS = { fetch: vi.fn() };

    await worker.scheduled({ cron: "20 * * * *" }, { ASSETS });

    expect(ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("runs the rebuild check at the other time", async () => {
    await expect(
      worker.scheduled({ cron: "5 * * * *" }, { ASSETS: { fetch: vi.fn() } }),
    ).rejects.toThrow("DEPLOY_HOOK_URL");
  });

  it("is scheduled for both", () => {
    const wranglerConfig = readFileSync("wrangler.jsonc", "utf8");

    expect(wranglerConfig).toContain('["5 * * * *", "20 * * * *"]');
  });
});
