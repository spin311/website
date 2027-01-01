import { describe, expect, it, vi } from "vitest";

import { DiscordError } from "../../scripts/discord/api.mjs";
import type { PublicGame } from "../../scripts/discord/pickGames.mjs";
import { postNewGames } from "../../scripts/discord/postNewGames.mjs";
import { NOW, publicGame, publicList } from "./fixtures/discord/publicGame";

const DAY = 24 * 60 * 60 * 1000;
const OLD = publicGame({ title: "Old" });
const NEW = publicGame({ title: "New" });

/** A channel with a store like Cloudflare's KV: it refuses a second write to a key within a second. */
function channel(channelId = "42", entries = new Map<string, string>()) {
  let clock = 0;
  const writtenAt = new Map<string, number>();
  const sleep = vi.fn((ms: number) => {
    clock += ms;
    return Promise.resolve();
  });
  const store = {
    get: vi.fn((key: string) => Promise.resolve(entries.get(key) ?? null)),
    put: vi.fn((key: string, value: string) => {
      if (clock - (writtenAt.get(key) ?? -Infinity) < 1000) {
        return Promise.reject(new Error("KV PUT failed: 429"));
      }
      writtenAt.set(key, clock);
      entries.set(key, value);
      return Promise.resolve();
    }),
  };
  let lastId = 0;
  const discord = {
    send: vi.fn<(message: object, image: object | null) => Promise<string>>(
      () => Promise.resolve(String((lastId += 1))),
    ),
    publish: vi.fn<(messageId: string) => Promise<void>>(() =>
      Promise.resolve(),
    ),
  };
  const readImage = vi.fn(() => Promise.resolve(new Blob(["x"])));
  const run = (
    games: PublicGame[],
    now = NOW,
    failedSources: string[] = [],
  ) => {
    clock += 60 * 60 * 1000;
    return postNewGames({
      list: { ...publicList(games), failedSources },
      store,
      channelId,
      discord,
      readImage,
      now,
      sleep,
    });
  };
  return { run, store, discord, readImage, entries };
}

describe("posting new games", () => {
  it("only remembers the games on the first run", async () => {
    const { run, discord } = channel();

    await expect(run([OLD])).resolves.toEqual({ posted: 0, published: 0 });
    await run([OLD]);

    expect(discord.send).not.toHaveBeenCalled();
    expect(discord.publish).not.toHaveBeenCalled();
  });

  it("posts and publishes a new game once", async () => {
    const { run, discord } = channel();
    await run([OLD]);

    await expect(run([OLD, NEW])).resolves.toEqual({ posted: 1, published: 1 });
    await expect(run([OLD, NEW])).resolves.toEqual({ posted: 0, published: 0 });

    expect(discord.send).toHaveBeenCalledTimes(1);
    expect(discord.publish).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("publishes later what it couldn't publish, without posting again", async () => {
    const { run, discord } = channel();
    await run([]);
    discord.publish.mockRejectedValueOnce(new DiscordError(500, "down"));

    await expect(run([NEW])).rejects.toThrow("down");
    await run([NEW]);

    expect(discord.send).toHaveBeenCalledTimes(1);
    expect(discord.publish).toHaveBeenCalledTimes(2);
  });

  it("counts a message that was already published as done", async () => {
    const { run, discord } = channel();
    await run([]);
    discord.publish.mockRejectedValueOnce(
      new DiscordError(400, "already crossposted", 40033),
    );

    await run([NEW]);
    await run([NEW]);

    expect(discord.publish).toHaveBeenCalledTimes(1);
  });

  it("sends nothing when it can't remember what it sent", async () => {
    const { run, store, discord } = channel();
    await run([]);
    store.put.mockRejectedValue(new Error("KV PUT failed: daily limit"));

    await expect(run([NEW])).rejects.toThrow("daily limit");

    expect(discord.send).not.toHaveBeenCalled();
  });

  it("waits with the first run until every source could be read", async () => {
    const { run, discord } = channel();

    await run([OLD], NOW, ["GamerPower"]);
    await run([OLD, NEW]);
    await run([OLD, NEW]);

    expect(discord.send).not.toHaveBeenCalled();
  });

  it("gives up on a message a moderator deleted", async () => {
    const { run, discord } = channel();
    await run([]);
    discord.publish.mockRejectedValueOnce(new DiscordError(404, "gone"));

    await run([NEW]);
    await run([NEW]);

    expect(discord.send).toHaveBeenCalledTimes(1);
    expect(discord.publish).toHaveBeenCalledTimes(1);
  });

  it("handles at most 8 games a run and the rest in the next", async () => {
    const { run } = channel();
    await run([]);
    const games = Array.from({ length: 10 }, (_, index) =>
      publicGame({ title: `Game ${index}` }),
    );

    await expect(run(games)).resolves.toEqual({ posted: 8, published: 8 });
    await expect(run(games)).resolves.toEqual({ posted: 2, published: 2 });
  });

  it("goes on after a game Discord refuses, and still reports it", async () => {
    const { run, discord } = channel();
    await run([]);
    discord.send.mockRejectedValueOnce(new DiscordError(400, "bad embed"));

    await expect(run([OLD, NEW])).rejects.toThrow("bad embed");

    expect(discord.send).toHaveBeenCalledTimes(2);
    expect(discord.publish).toHaveBeenCalledTimes(1);
  });

  it("stops when Discord is limiting or refusing everything", async () => {
    const { run, discord } = channel();
    await run([]);
    discord.send.mockRejectedValue(new DiscordError(429, "slow down"));

    await expect(run([OLD, NEW])).rejects.toThrow("slow down");

    expect(discord.send).toHaveBeenCalledTimes(1);
  });

  it("posts without the picture when it can't be read", async () => {
    const { run, discord, readImage } = channel();
    await run([]);
    readImage.mockRejectedValueOnce(new Error("HTTP 404"));

    await run([NEW]);

    expect(discord.send.mock.calls[0][1]).toBeNull();
    expect(discord.send.mock.calls[0][0]).not.toHaveProperty("embeds.0.image");
  });

  it("starts clean in another channel, without a flood", async () => {
    const first = channel("42");
    await first.run([OLD]);
    const second = channel("43", first.entries);

    await second.run([OLD, NEW]);

    expect(second.discord.send).not.toHaveBeenCalled();
  });

  it("remembers a listed game for 60 more days, written once a day", async () => {
    const { run, store } = channel();
    await run([OLD]);
    store.put.mockClear();

    await run([OLD], NOW + DAY / 24);
    expect(store.put).not.toHaveBeenCalled();

    const stillFree = { ...OLD, endsAt: null };
    await run([stillFree], NOW + DAY);
    expect(store.put).toHaveBeenCalledExactlyOnceWith(
      "42:Epic Games:old",
      expect.any(String),
      { expirationTtl: 60 * 24 * 60 * 60 },
    );
  });
});
