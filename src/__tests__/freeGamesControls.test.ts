import { describe, expect, it } from "vitest";

import type { FreeGame } from "../../scripts/free-games/model.mjs";
import {
  applyControls,
  controlsFromSearch,
  DEFAULT_CONTROLS,
  devicesIn,
  devicesOf,
  searchWithControls,
} from "../components/free-games/controls";
import {
  gameKey,
  parseOwned,
  toggleOwned,
} from "../components/free-games/ownedGames";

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

describe("the choices in the page's address", () => {
  it("survive a round trip and leave other parameters alone", () => {
    const controls = {
      store: "Epic Games",
      device: "mobile",
      sort: "price",
    } as const;
    const search = searchWithControls("?utm_source=x", controls);

    expect(search).toBe(
      "?utm_source=x&store=Epic+Games&device=mobile&sort=price",
    );
    expect(controlsFromSearch(search)).toEqual(controls);
  });

  it("are left out when they are the defaults", () => {
    expect(
      searchWithControls("?store=Steam&sort=price", DEFAULT_CONTROLS),
    ).toBe("");
  });

  it("fall back to the defaults when unknown", () => {
    expect(controlsFromSearch("?sort=toString&device=fridge")).toEqual(
      DEFAULT_CONTROLS,
    );
  });
});

describe("the games a visitor has", () => {
  it("are known by store and title, which outlive a change of id", () => {
    const first = game({ id: "gp-1", title: "Fortune Seller" });
    const later = game({ id: "epic-fortune-seller", title: "Fortune  seller" });

    expect(gameKey(first)).toBe(gameKey(later));
  });

  it("can be marked and unmarked", () => {
    const marked = toggleOwned([], "a");

    expect(marked).toEqual(["a"]);
    expect(toggleOwned(marked, "a")).toEqual([]);
  });

  it("ignore broken storage", () => {
    expect(parseOwned("{oops")).toEqual([]);
    expect(parseOwned('{"a":1}')).toEqual([]);
    expect(parseOwned('["a",1]')).toEqual(["a"]);
    expect(parseOwned(null)).toEqual([]);
  });
});
