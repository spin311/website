import { afterEach, describe, expect, it, vi } from "vitest";

import { toPublicJson } from "../../scripts/free-games/feeds.mjs";
import type { FreeGame } from "../../scripts/free-games/model.mjs";
import { runWeeklyEmail } from "../../scripts/free-games/sendWeeklyEmail.mjs";
import {
  hasTodaysEpicGame,
  pickGames,
  weeklyEmail,
} from "../../scripts/free-games/weeklyEmail.mjs";

const NOW = Date.parse("2026-12-31T17:20:00Z");

function game(overrides: Partial<FreeGame>): FreeGame {
  return {
    id: "g",
    title: "A Game",
    store: "Epic Games",
    isStoreLink: true,
    url: "https://store.epicgames.com/p/a-game",
    image: null,
    worth: "$19.99",
    platforms: null,
    startsAt: null,
    endsAt: null,
    isEndDateOnly: false,
    addedAt: "2026-12-31T16:00:00Z",
    ...overrides,
  };
}

const listOf = (games: FreeGame[], updatedAt = "2026-12-31T16:10:00Z") =>
  toPublicJson({ updatedAt, games, extras: [], past: [], failedSources: [] });

const titles = (games: { title: string }[]) => games.map(({ title }) => title);

describe("the games in the weekly email", () => {
  it("lists new games first, then those that end before the next email", () => {
    const old = "2026-12-01T10:00:00Z";
    const list = listOf([
      game({ title: "New" }),
      game({
        title: "Ending",
        addedAt: old,
        endsAt: "2027-01-05T18:00:00Z",
      }),
      game({ title: "Old, no end", addedAt: old }),
      game({
        title: "Old, later",
        addedAt: old,
        endsAt: "2027-02-01T00:00:00Z",
      }),
      game({ title: "Nearly over", endsAt: "2026-12-31T20:00:00Z" }),
      game({ title: "Key giveaway", isStoreLink: false }),
      game({
        title: "Mature",
        details: {
          tags: [],
          usesAi: null,
          isMature: true,
          positivePercent: null,
        },
      }),
      game({ title: "Tomorrow", startsAt: "2027-01-01T16:00:00Z" }),
    ]);

    const { fresh, ending, next } = pickGames(list, NOW);

    expect(titles(fresh)).toEqual(["New"]);
    expect(titles(ending)).toEqual(["Ending"]);
    expect(next?.title).toBe("Tomorrow");
  });

  it("knows whether Epic's game of the day is in the list yet", () => {
    expect(hasTodaysEpicGame(listOf([game({})]), NOW)).toBe(true);
    expect(
      hasTodaysEpicGame(
        listOf([game({ addedAt: "2026-12-30T16:00:00Z" })]),
        NOW,
      ),
    ).toBe(false);
    expect(hasTodaysEpicGame(listOf([game({ store: "Steam" })]), NOW)).toBe(
      false,
    );
  });
});

describe("the weekly email's text", () => {
  it("names the games, their end and an unsubscribe link in both versions", () => {
    const email = weeklyEmail(
      listOf([
        game({ title: "One", endsAt: "2027-01-01T16:00:00Z" }),
        game({
          title: "Two",
          endsAt: "2027-01-03T23:59:59Z",
          isEndDateOnly: true,
        }),
        game({ title: "Three", platforms: "Android, iOS" }),
      ]),
      NOW,
    )!;

    expect(email.subject).toBe("Free this week: One, Two and 1 more");
    for (const body of [email.html, email.text]) {
      expect(body).toContain("free until Fri 1 Jan, 16:00 UTC");
      expect(body).toContain("free until Sun 3 Jan");
      expect(body).toContain("Android, iOS");
      expect(body).toContain("{{{RESEND_UNSUBSCRIBE_URL}}}");
    }
  });

  it("can't be changed by a game's title", () => {
    const email = weeklyEmail(
      listOf([game({ title: '<img src=x> {{{contact.email}}} & "co"' })]),
      NOW,
    )!;

    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("&lt;img src=x&gt; contact.email &amp;");
    expect(email.text).not.toContain("{{{contact");
    expect(email.subject).not.toContain("{");
  });

  it("isn't made in a week without games", () => {
    expect(weeklyEmail(listOf([]), NOW)).toBeNull();
  });
});

describe("a run of the weekly email", () => {
  const options = {
    readList: async () =>
      (await fetch("https://site.example/free-games.json")).json() as unknown,
    apiKey: "test-key",
    segmentId: "seg",
    from: "Free games <games@news.example>",
    replyTo: "me@example.com",
    isSending: false,
    now: NOW,
  };

  function mockApi(list: unknown, names: string[] = []) {
    const created: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        created.push(
          JSON.parse(init.body as string) as Record<string, unknown>,
        );
        return Promise.resolve(Response.json({ id: "b1" }));
      }
      return Promise.resolve(
        Response.json(
          url.startsWith("https://api.resend.com/")
            ? { data: names.map((name) => ({ name })) }
            : list,
        ),
      );
    });
    return created;
  }

  afterEach(() => vi.unstubAllGlobals());

  it("leaves a draft unless it is told to send", async () => {
    const created = mockApi(listOf([game({})]));

    await runWeeklyEmail(options);
    await runWeeklyEmail({ ...options, isSending: true });

    expect(created.map(({ send }) => send)).toEqual([false, true]);
    expect(created[0]).toMatchObject({
      segment_id: "seg",
      name: "free-games-2026-12-31",
      reply_to: "me@example.com",
    });
  });

  it("makes one email a week", async () => {
    const created = mockApi(listOf([game({})]), ["free-games-2026-12-31"]);

    await runWeeklyEmail({ ...options, isSending: true });

    expect(created).toEqual([]);
  });

  it("waits for Epic's new game until the evening's last run", async () => {
    const created = mockApi(listOf([game({ store: "Steam" })]));

    expect(await runWeeklyEmail(options)).toContain("waiting");
    expect(created).toEqual([]);

    await runWeeklyEmail({
      ...options,
      now: Date.parse("2026-12-31T20:20:00Z"),
    });
    expect(created).toHaveLength(1);
  });

  it("never mails an old list", async () => {
    const created = mockApi(listOf([game({})], "2026-12-29T10:00:00Z"));

    await expect(runWeeklyEmail(options)).rejects.toThrow("the list is from");
    expect(created).toEqual([]);
  });

  it("does nothing until it is set up", async () => {
    const created = mockApi(listOf([game({})]));

    expect(await runWeeklyEmail({ ...options, apiKey: undefined })).toMatch(
      /^off/,
    );
    expect(created).toEqual([]);
  });
});
