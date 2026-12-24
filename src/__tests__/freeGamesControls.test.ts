import { describe, expect, it } from "vitest";

import type { FreeGame, GameDetails } from "../../scripts/free-games/model.mjs";
import {
  applyControls,
  type Controls,
  controlsFromSearch,
  DEFAULT_CONTROLS,
  devicesIn,
  devicesOf,
  searchWithControls,
  tagsIn,
} from "../components/free-games/controls";

function game(overrides: Partial<FreeGame>): FreeGame {
  return {
    id: "gp-1",
    title: "A Game",
    store: "Steam",
    isStoreLink: true,
    url: "https://store.steampowered.com/app/1/",
    image: null,
    worth: null,
    platforms: null,
    startsAt: null,
    endsAt: null,
    isEndDateOnly: false,
    addedAt: null,
    ...overrides,
  };
}

const ids = (games: FreeGame[]) => games.map(({ id }) => id);

describe("sorting and filtering the free games", () => {
  const cheap = game({
    id: "cheap",
    store: "itch.io",
    worth: "$4.99",
    addedAt: "2026-12-20T00:00:00.000Z",
  });
  const mobile = game({
    id: "mobile",
    platforms: "Android, iOS",
    addedAt: "2026-12-24T00:00:00.000Z",
  });
  const dear = game({
    id: "dear",
    worth: "$24.99",
    addedAt: "2026-12-10T00:00:00.000Z",
  });
  const games = [cheap, mobile, dear];

  it("keeps the list's own order, ending soonest first, by default", () => {
    expect(applyControls(games, DEFAULT_CONTROLS)).toEqual(games);
  });

  it("sorts by date added and by price, unknown prices last", () => {
    const by = (sort: "newest" | "price") =>
      ids(applyControls(games, { ...DEFAULT_CONTROLS, sort }));

    expect(by("newest")).toEqual(["mobile", "cheap", "dear"]);
    expect(by("price")).toEqual(["dear", "cheap", "mobile"]);
  });

  it("filters by store and device together", () => {
    const shown = applyControls(games, {
      ...DEFAULT_CONTROLS,
      store: "Steam",
      device: "pc",
    });

    expect(ids(shown)).toEqual(["dear"]);
  });

  it("reads the device from the platforms, a PC when there are none", () => {
    expect(devicesOf(game({}))).toEqual(["pc"]);
    expect(devicesOf(mobile)).toEqual(["mobile"]);
    expect(devicesOf(game({ platforms: "VR" }))).toEqual(["vr"]);
    expect(devicesOf(game({ platforms: "PC, Android" }))).toEqual([
      "pc",
      "mobile",
    ]);
    expect(devicesIn(games)).toEqual(["pc", "mobile"]);
  });
});

describe("searching, tags and hidden games", () => {
  const withDetails = (id: string, details: Partial<GameDetails>) =>
    game({
      id,
      details: {
        tags: [],
        usesAi: null,
        isMature: null,
        positivePercent: null,
        ...details,
      },
    });
  const usesAi = withDetails("ai", { usesAi: true, tags: ["horror"] });
  const mature = withDetails("mature", {
    isMature: true,
    tags: ["horror", "rpg"],
  });
  const unknown = game({ id: "unknown", title: "My Time at Sandrock" });
  const games = [usesAi, mature, unknown];
  const shown = (change: Partial<Controls>) =>
    ids(applyControls(games, { ...DEFAULT_CONTROLS, ...change }));

  it("finds a title whatever its case, spaces and punctuation", () => {
    expect(shown({ query: "TIME-at sand" })).toEqual(["unknown"]);
    expect(shown({ query: "  " })).toEqual(ids(games));
  });

  it("hides only what a store labelled", () => {
    expect(shown({ hidden: ["ai"] })).toEqual(["mature", "unknown"]);
    expect(shown({ hidden: ["ai", "mature"] })).toEqual(["unknown"]);
  });

  it("filters by tag and lists the tags, most common first", () => {
    expect(shown({ tag: "rpg" })).toEqual(["mature"]);
    expect(tagsIn(games)).toEqual([
      { tag: "horror", count: 2 },
      { tag: "rpg", count: 1 },
    ]);
  });
});

describe("the choices in the page's address", () => {
  it("survive a round trip and leave other parameters alone", () => {
    const controls: Controls = {
      query: "dark meadow",
      store: "Epic Games",
      device: "mobile",
      tag: "horror",
      hidden: ["ai", "mature"],
      sort: "price",
    };
    const search = searchWithControls("?utm_source=x", controls);

    expect(search).toBe(
      "?utm_source=x&q=dark+meadow&tag=horror&hide=ai%2Cmature&store=Epic+Games&device=mobile&sort=price",
    );
    expect(controlsFromSearch(search)).toEqual(controls);
  });

  it("are left out when they are the defaults", () => {
    expect(
      searchWithControls("?store=Steam&sort=price", DEFAULT_CONTROLS),
    ).toBe("");
  });

  it("fall back to the defaults when unknown", () => {
    expect(
      controlsFromSearch("?sort=toString&device=fridge&tag=x&hide=all"),
    ).toEqual(DEFAULT_CONTROLS);
  });
});
