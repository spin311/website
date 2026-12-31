import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import worker from "../../worker/index.mjs";
import { NOW, publicGame, publicList } from "./fixtures/discord/publicGame";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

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

  it("runs one job for each time in wrangler.jsonc", async () => {
    const config = readFileSync("wrangler.jsonc", "utf8");
    const crons = JSON.parse(
      /"crons": (\[[^\]]*\])/.exec(config)?.[1] ?? "[]",
    ) as string[];

    const jobs = await Promise.all(
      crons.map((cron) =>
        worker
          .scheduled({ cron }, { ASSETS: { fetch: vi.fn() } })
          .then(() => "discord")
          .catch(() => "rebuild"),
      ),
    );

    expect(jobs.sort()).toEqual(["discord", "rebuild"]);
  });

  it("posts a new game with its picture from the site's own files", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const game = publicGame();
    const files: Record<string, () => Response> = {
      "/free-games.json": () =>
        Response.json({ ...publicList([game]), failedSources: [] }),
      "/assets/free-games/epic-crab.webp": () => new Response("picture"),
    };
    const ASSETS = {
      fetch: vi.fn((url: URL) => Promise.resolve(files[url.pathname]())),
    };
    const entries = new Map([["42:started", "2026-12-30"]]);
    const DISCORD_POSTED = {
      get: (key: string) => Promise.resolve(entries.get(key) ?? null),
      put: (key: string, value: string) => {
        entries.set(key, value);
        return Promise.resolve();
      },
    };
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(Response.json({ id: "7" })),
    );
    vi.stubGlobal("fetch", fetch);

    await worker.scheduled(
      { cron: "20 * * * *" },
      {
        ASSETS,
        DISCORD_POSTED,
        DISCORD_BOT_TOKEN: "test-key",
        DISCORD_CHANNEL_ID: "42",
      },
    );

    expect(fetch).toHaveBeenCalledTimes(2);
    const body = fetch.mock.calls[0][1]?.body as FormData;
    expect(await (body.get("files[0]") as File).text()).toBe("picture");
    expect(fetch.mock.calls[1][0]).toContain(
      "/channels/42/messages/7/crosspost",
    );
    expect(entries.get("42:Epic Games:anothercrabstreasure")).toContain(
      '"isPublished":true',
    );
  });
});
