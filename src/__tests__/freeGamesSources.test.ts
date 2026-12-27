import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { parseEpic } from "../../scripts/free-games/epic.mjs";
import { parseGamerPower } from "../../scripts/free-games/gamerpower.mjs";
import { parseGog } from "../../scripts/free-games/gog.mjs";
import { parseSteam } from "../../scripts/free-games/steam.mjs";

const fixture = (name: string) =>
  readFileSync(
    new URL(`./fixtures/free-games/${name}`, import.meta.url),
    "utf8",
  );
const json = (name: string): unknown => JSON.parse(fixture(name));

const NOW = Date.parse("2026-12-18T09:00:00Z");

describe("Epic's free games feed", () => {
  const games = parseEpic(json("epic.json"), NOW);

  it("lists the current free game with its store page and times", () => {
    const sandrock = games.find((game) => game.title === "My Time at Sandrock");

    expect(sandrock).toMatchObject({
      id: "epic-my-time-at-sandrock",
      store: "Epic Games",
      isStoreLink: true,
      url: "https://store.epicgames.com/en-US/p/my-time-at-sandrock",
      startsAt: "2026-12-17T16:00:00.000Z",
      endsAt: "2026-12-18T16:00:00.000Z",
      isEndDateOnly: false,
    });
    expect(sandrock?.imageUrl).toMatch(
      /^https:\/\/cdn1\.epicgames\.com\/.+\?resize=1&w=460&quality=medium$/,
    );
  });

  it("lists the next mystery game by its short name, linked to Epic's free games page", () => {
    const mystery = games.find((game) => game.title.startsWith("Mystery"));

    expect(mystery).toMatchObject({
      title: "Mystery Game 3",
      url: "https://store.epicgames.com/en-US/free-games",
      startsAt: "2026-12-18T16:00:00.000Z",
    });
  });

  it("ignores promotions that aren't free", () => {
    expect(games.map((game) => game.title)).not.toContain("Half Price Game");
  });

  it("rejects a feed of another shape", () => {
    expect(() => parseEpic({ data: {} }, NOW)).toThrow(/Epic/);
  });
});

describe("GamerPower's giveaways", () => {
  const games = parseGamerPower(json("gamerpower.json"), NOW);
  const byId = (id: string) => games.find((game) => game.id === id);

  it("cleans the title and reads the store from it", () => {
    expect(byId("gp-1482")).toMatchObject({
      title: "Will Glow the Wisp",
      store: "itch.io",
      worth: null,
      addedAt: expect.stringMatching(/Z$/) as string,
      platforms: null,
    });
    expect(byId("gp-3878")).toMatchObject({ title: "TTPK", store: "STOVE" });
    expect(byId("gp-3716")).toMatchObject({
      title: "Dwarven Realms",
      store: "Steam",
    });
  });

  it("reads the store from the platforms when the title names none", () => {
    expect(byId("gp-3889")).toMatchObject({
      title: "The Dark Meadow",
      store: "Epic Games",
      platforms: "Android, iOS",
    });
  });

  it("names Meta's store for Rift and Quest games", () => {
    expect(byId("gp-3251")).toMatchObject({
      title: "Sharknado VR",
      store: "Meta",
      platforms: "VR",
    });
  });

  it("keeps the giveaway's own label when it names no known store", () => {
    expect(byId("gp-3890")).toMatchObject({
      title: "Rail Story",
      store: "Humble",
    });
  });

  it("gives the last day, not a time, as the end", () => {
    expect(byId("gp-3889")).toMatchObject({
      endsAt: "2026-12-24T23:59:59.000Z",
      isEndDateOnly: true,
    });
    expect(byId("gp-3334")).toMatchObject({ endsAt: null });
  });

  it("links GamerPower's giveaway page until the link is followed", () => {
    expect(byId("gp-3889")).toMatchObject({
      url: "https://www.gamerpower.com/open/the-dark-meadow-mobile-giveaway",
      isStoreLink: false,
      imageUrl: "https://www.gamerpower.com/offers/1b/6b24205b9fe59.jpg",
    });
  });

  it("drops entries without a title, with an unsafe link or already ended", () => {
    expect(byId("gp-9001")).toBeUndefined();
    expect(byId("gp-9002")).toBeUndefined();
    expect(byId("gp-9003")).toBeUndefined();
    expect(games).toHaveLength(8);
  });

  it("rejects an answer that isn't a list", () => {
    expect(() => parseGamerPower({ status: 0 }, NOW)).toThrow(/GamerPower/);
  });
});

describe("Steam's free-to-keep search", () => {
  it("lists only games whose price is 0 after a 100% discount", () => {
    const games = parseSteam(fixture("steam.html"));

    expect(games).toEqual([
      {
        id: "steam-123",
        title: "Free Keeper",
        store: "Steam",
        isStoreLink: true,
        url: "https://store.steampowered.com/app/123/Free_Keeper/",
        imageUrl:
          "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/123/def/header.jpg",
        worth: "$9.99",
        platforms: null,
        startsAt: null,
        endsAt: null,
        isEndDateOnly: false,
        addedAt: null,
      },
    ]);
  });

  it("returns nothing when the search finds nothing", () => {
    const empty = '<div id="search_result_container"><div></div></div>';

    expect(parseSteam(empty)).toEqual([]);
  });

  it("fails when the rows carry no prices, so a changed page isn't read as no games", () => {
    const changed =
      '<div id="search_result_container"><a class="search_result_row" data-ds-appid="1" href="https://store.steampowered.com/app/1/X/"><span class="title">X</span></a></div>';

    expect(() => parseSteam(changed)).toThrow(/Steam/);
  });

  it("fails when the page has no result list, so a changed page isn't read as no games", () => {
    expect(() => parseSteam("<html><body>Access denied</body></html>")).toThrow(
      /Steam/,
    );
  });
});

describe("GOG's homepage giveaway", () => {
  it("lists the running giveaway, linked to the homepage banner where it is claimed", () => {
    expect(parseGog(fixture("gog-giveaway.html"), NOW)).toEqual([
      {
        id: "gog-beyond-a-steel-sky",
        title: "Beyond a Steel Sky",
        store: "GOG",
        isStoreLink: true,
        url: "https://www.gog.com/en/#giveaway",
        pageUrl: "https://www.gog.com/en/game/beyond_a_steel_sky",
        imageUrl:
          "https://images.gog-statics.com/abc_product_tile_extended_432x243.jpg",
        worth: null,
        platforms: null,
        startsAt: null,
        endsAt: "2026-12-20T13:00:00.000Z",
        isEndDateOnly: false,
        addedAt: null,
      },
    ]);
  });

  it("asks for a small picture instead of the original, which can be over 1 MB", () => {
    const html = fixture("gog-giveaway.html").replace(
      "abc_product_tile_extended_432x243.jpg",
      "8cd8ee03.png",
    );

    expect(parseGog(html, NOW)[0].imageUrl).toBe(
      "https://images.gog-statics.com/8cd8ee03_product_tile_extended_432x243.jpg",
    );
  });

  it("returns nothing between giveaways", () => {
    expect(parseGog(fixture("gog-none.html"), NOW)).toEqual([]);
  });

  it("fails when the homepage has no store data", () => {
    expect(() => parseGog("<html></html>", NOW)).toThrow(/GOG/);
  });
});
