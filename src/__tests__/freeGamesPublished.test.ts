import { describe, expect, it } from "vitest";

import { toPublicJson } from "../../scripts/free-games/feeds.mjs";
import { isAllowedImageHost } from "../../scripts/free-games/images.mjs";
import type { FreeGame } from "../../scripts/free-games/model.mjs";
import { publishedFrom } from "../../scripts/free-games/published.mjs";

const NOW = Date.parse("2027-01-01T14:22:00Z");

const GAME: FreeGame = {
  id: "gp-3924",
  title: "Mark of the Deep",
  store: "Epic Games",
  isStoreLink: true,
  url: "https://store.epicgames.com/p/mark-of-the-deep",
  pageUrl: "https://example.com/mark-of-the-deep",
  image: "/assets/free-games/gp-3924.webp",
  worth: "$19.99",
  platforms: "Android, iOS",
  startsAt: null,
  endsAt: "2027-01-07T16:00:00.000Z",
  isEndDateOnly: false,
  addedAt: "2026-12-31T11:35:48.000Z",
};

const published = (games: FreeGame[]) =>
  toPublicJson({
    updatedAt: "2027-01-01T14:20:30.910Z",
    games,
    extras: [],
    past: [],
    failedSources: [],
  }).games;

describe("the games kept when a source can't be read", () => {
  it("gives a game back as it was published", () => {
    const { image, ...rest } = GAME;

    expect(publishedFrom("GamerPower", published([GAME]), NOW)).toEqual([
      { ...rest, imageUrl: `https://svitspindler.com${image}` },
    ]);
  });

  it("keeps a key giveaway a giveaway", () => {
    const giveaway = { ...GAME, isStoreLink: false };

    const [kept] = publishedFrom("GamerPower", published([giveaway]), NOW);

    expect(kept.isStoreLink).toBe(false);
  });

  it("tells from the address whether an extra is on the store", () => {
    const [entry] = published([GAME]);
    const isOnStore = (url: string) =>
      publishedFrom("GamerPower", [{ ...entry, type: "code", url }], NOW)[0]
        .isStoreLink;

    expect(isOnStore("https://store.epicgames.com/p/a-bonus")).toBe(true);
    expect(isOnStore("https://example.com/a-bonus")).toBe(false);
  });

  it("takes only the failed source's games", () => {
    const games = published([
      GAME,
      { ...GAME, id: "steam-620" },
      { ...GAME, id: "gog-annas-quest" },
    ]);
    const ids = (source: string) =>
      publishedFrom(source, games, NOW).map(({ id }) => id);

    expect(ids("GamerPower")).toEqual(["gp-3924"]);
    expect(ids("Steam")).toEqual(["steam-620"]);
    expect(ids("GOG")).toEqual(["gog-annas-quest"]);
  });

  it("drops a game that has ended since", () => {
    const ended = { ...GAME, endsAt: "2027-01-01T14:00:00.000Z" };

    expect(publishedFrom("GamerPower", published([ended]), NOW)).toEqual([]);
  });

  it("has nothing to keep before the first list, or from a broken entry", () => {
    expect(publishedFrom("GamerPower", undefined, NOW)).toEqual([]);
    expect(
      publishedFrom(
        "GamerPower",
        [
          null,
          { id: "gp-1" },
          { ...published([GAME])[0], url: "javascript:x" },
        ],
        NOW,
      ),
    ).toEqual([]);
  });

  it("may copy the picture from the live site", () => {
    expect(
      isAllowedImageHost(
        "https://svitspindler.com/assets/free-games/gp-3924.webp",
      ),
    ).toBe(true);
  });
});
