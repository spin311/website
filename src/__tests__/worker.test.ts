import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import worker from "../../worker/index.mjs";
import { NOW, publicGame, publicList } from "./fixtures/discord/publicGame";
import { discordSigner } from "./fixtures/discord/signed";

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

describe("the Worker's Discord addresses", () => {
  const visit = (path: string, env: object, options?: RequestInit) => {
    const ASSETS = {
      fetch: vi.fn(() =>
        Promise.resolve(new Response("not found", { status: 404 })),
      ),
    };
    return worker.fetch(
      new Request(`https://svitspindler.com${path}`, options),
      { ASSETS, ...env },
      { waitUntil: vi.fn() },
    );
  };

  it("leads to the invite and to adding the bot", async () => {
    const env = {
      DISCORD_INVITE_URL: "https://discord.gg/example",
      DISCORD_APP_ID: "9",
    };

    const invite = await visit("/discord", env);
    const bot = await visit("/discord/bot", env);

    expect(invite.status).toBe(302);
    expect(invite.headers.get("location")).toBe("https://discord.gg/example");
    expect(bot.headers.get("location")).toBe(
      "https://discord.com/oauth2/authorize?client_id=9&scope=bot+applications.commands&permissions=536871936",
    );
  });

  it("shows the 404 page until they are set up", async () => {
    const interaction = { method: "POST", body: "{}" };

    expect((await visit("/discord", {})).status).toBe(404);
    expect((await visit("/discord/bot", {})).status).toBe(404);
    expect((await visit("/discord/interactions", {}, interaction)).status).toBe(
      404,
    );
    expect((await visit("/nowhere", {})).status).toBe(404);
  });

  it("answers Discord, and nobody else", async () => {
    const { publicKey, signed } = await discordSigner();
    const env = {
      DISCORD_APP_ID: "9",
      DISCORD_BOT_TOKEN: "test-key",
      DISCORD_CHANNEL_ID: "42",
      DISCORD_PUBLIC_KEY: publicKey,
    };
    const ping = await signed({ type: 1 });

    const real = await worker.fetch(ping, env, { waitUntil: vi.fn() });
    const fake = await visit("/discord/interactions", env, {
      method: "POST",
      body: '{"type":1}',
    });

    expect(await real.json()).toEqual({ type: 1 });
    expect(fake.status).toBe(401);
  });

  it("registers the commands even when posting fails", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(Response.json([])),
    );
    vi.stubGlobal("fetch", fetch);

    const run = worker.scheduled(
      { cron: "20 * * * *" },
      {
        ASSETS: { fetch: () => Promise.reject(new Error("list unreadable")) },
        DISCORD_POSTED: {
          get: () => Promise.resolve(null),
          put: () => Promise.resolve(),
        },
        DISCORD_APP_ID: "9",
        DISCORD_BOT_TOKEN: "test-key",
        DISCORD_CHANNEL_ID: "42",
        DISCORD_PUBLIC_KEY: "ab",
      },
    );

    await expect(run).rejects.toThrow("list unreadable");
    expect(fetch.mock.calls[0][0]).toBe(
      "https://discord.com/api/v10/applications/9/commands",
    );
  });

  it("registers no commands that couldn't be answered", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal("fetch", fetch);

    await worker.scheduled(
      { cron: "20 * * * *" },
      { DISCORD_APP_ID: "9", DISCORD_BOT_TOKEN: "test-key" },
    );

    expect(fetch).not.toHaveBeenCalled();
  });
});
