import { describe, expect, it } from "vitest";

import type { FreeGame, GameDetails } from "../../scripts/free-games/model.mjs";
import {
  applyControls,
  availableControls,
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

  it("starts with the highest normal price, unknown prices last", () => {
    expect(ids(applyControls(games, DEFAULT_CONTROLS))).toEqual([
      "dear",
      "cheap",
      "mobile",
    ]);
  });

  it("sorts by Steam rating, games without one last", () => {
    const rated = (id: string, positivePercent: number | null) =>
      game({
        id,
        details: { tags: [], usesAi: null, isMature: null, positivePercent },
      });
    const list = [
      cheap,
      rated("none", null),
      rated("bad", 0),
      rated("good", 95),
    ];

    expect(
      ids(applyControls(list, { ...DEFAULT_CONTROLS, sort: "rating" })),
    ).toEqual(["good", "bad", "cheap", "none"]);
  });

  it("sorts by date added, or keeps the list's own order, ending soonest first", () => {
    const by = (sort: "newest" | "ending") =>
      ids(applyControls(games, { ...DEFAULT_CONTROLS, sort }));

    expect(by("newest")).toEqual(["mobile", "cheap", "dear"]);
    expect(by("ending")).toEqual(ids(games));
  });

  it("shows any of the chosen stores, on any of the chosen devices", () => {
    const shown = (change: Partial<Controls>) =>
      ids(
        applyControls(games, {
          ...DEFAULT_CONTROLS,
          sort: "ending",
          ...change,
        }),
      );

    expect(shown({ stores: ["Steam"] })).toEqual(["mobile", "dear"]);
    expect(shown({ stores: ["Steam", "itch.io"] })).toEqual(ids(games));
    expect(shown({ stores: ["Steam"], devices: ["pc"] })).toEqual(["dear"]);
    expect(shown({ devices: ["pc", "mobile"] })).toEqual(ids(games));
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

    const dlc = game({ title: "Holiday Express", baseGame: "Train Sim" });
    const query = { ...DEFAULT_CONTROLS, query: "train" };
    expect(applyControls([dlc], query)).toEqual([dlc]);
  });

  it("hides only what a store labelled", () => {
    expect(shown({ hidden: ["ai"] })).toEqual(["mature", "unknown"]);
    expect(shown({ hidden: ["ai", "mature"] })).toEqual(["unknown"]);
  });

  it("drops choices that no game has today", () => {
    const old = { ...DEFAULT_CONTROLS, stores: ["GOG", "Steam"] };

    expect(availableControls(old, games).stores).toEqual(["Steam"]);
  });

  it("filters by tags and lists the tags, most common first", () => {
    expect(shown({ tags: ["rpg"] })).toEqual(["mature"]);
    expect(shown({ tags: ["rpg", "horror"] })).toEqual(["ai", "mature"]);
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
      stores: ["Epic Games", "itch.io"],
      devices: ["pc", "mobile"],
      tags: ["rpg", "horror"],
      hidden: ["ai", "mature"],
      sort: "rating",
    };
    const search = searchWithControls("?utm_source=x", controls);

    expect(search).toBe(
      "?utm_source=x&q=dark+meadow&tag=rpg%2Chorror&hide=ai%2Cmature&store=Epic+Games%2Citch.io&device=pc%2Cmobile&sort=rating",
    );
    expect(controlsFromSearch(search)).toEqual(controls);
  });

  it("keep the DLC list's choices apart from the games'", () => {
    const own = { ...DEFAULT_CONTROLS, tags: ["horror" as const] };
    const search = searchWithControls("?tag=rpg", own, "dlc_");

    expect(search).toBe("?tag=rpg&dlc_tag=horror");
    expect(controlsFromSearch(search).tags).toEqual(["rpg"]);
    expect(controlsFromSearch(search, "dlc_")).toEqual(own);
  });

  it("are left out when they are the defaults", () => {
    expect(
      searchWithControls("?store=Steam&sort=newest", DEFAULT_CONTROLS),
    ).toBe("");
  });

  it("fall back to the defaults when unknown", () => {
    expect(
      controlsFromSearch("?sort=toString&device=fridge&tag=x&hide=all"),
    ).toEqual(DEFAULT_CONTROLS);
  });
});
