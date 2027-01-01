import { describe, expect, it } from "vitest";

import { gameKey, postableGames } from "../../scripts/discord/pickGames.mjs";
import { NOW, publicGame, publicList } from "./fixtures/discord/publicGame";

const titles = (...games: ReturnType<typeof publicGame>[]) =>
  postableGames(publicList(games), NOW).map((game) => game.title);

describe("which games are posted", () => {
  it("takes games free now on Epic Games, Steam and GOG", () => {
    expect(
      titles(
        publicGame({ title: "A", store: "Epic Games" }),
        publicGame({ title: "B", store: "Steam" }),
        publicGame({ title: "C", store: "GOG" }),
        publicGame({ title: "D", store: "itch.io" }),
        publicGame({ title: "E", store: "Prime Gaming" }),
      ),
    ).toEqual(["A", "B", "C"]);
  });

  it("leaves out key giveaways, mature games and ended offers", () => {
    expect(
      titles(
        publicGame({ type: "giveaway" }),
        publicGame({ isMature: true }),
        publicGame({ endsAt: "2026-12-31T11:00:00.000Z" }),
      ),
    ).toEqual([]);
  });

  it("waits until the list was read after the game became free", () => {
    const started = "2026-12-31T11:30:00.000Z";

    expect(titles(publicGame({ title: "A", startsAt: started }))).toEqual([]);
    expect(
      titles(publicGame({ title: "A", startsAt: "2026-12-31T11:00:00.000Z" })),
    ).toEqual(["A"]);
    expect(titles(publicGame({ title: "Mystery Game 16" }))).toEqual([]);
  });

  it("puts the game listed first at the top", () => {
    expect(
      titles(
        publicGame({ title: "New", addedAt: "2026-12-31T08:00:00.000Z" }),
        publicGame({ title: "Undated", addedAt: null }),
        publicGame({ title: "Old", addedAt: "2026-12-29T08:00:00.000Z" }),
      ),
    ).toEqual(["Undated", "Old", "New"]);
  });

  it("refuses a list it can't read", () => {
    expect(() => postableGames({ games: [] }, NOW)).toThrow("free games list");
    expect(() => postableGames(null, NOW)).toThrow("free games list");
  });
});

describe("a game's key", () => {
  it("stays the same when another source lists the game", () => {
    const fromEpic = publicGame({
      id: "epic-1",
      title: "Another Crab's Treasure",
    });
    const fromGamerPower = publicGame({
      id: "gp-3",
      title: "Another Crabs Treasure",
    });

    expect(gameKey(fromEpic)).toBe(gameKey(fromGamerPower));
    expect(gameKey({ ...fromEpic, store: "GOG" })).not.toBe(gameKey(fromEpic));
  });
});
