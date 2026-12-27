import { describe, expect, it } from "vitest";

import {
  combineDetails,
  fillFromPublished,
  isSameGame,
  pageDetails,
  parseSteamItems,
  publishedDetails,
  steamAppIdFromSearch,
  steamAppIdIn,
  worthOrSteamPrice,
} from "../../scripts/free-games/details.mjs";
import { steamAppId } from "../../scripts/free-games/prices.mjs";
import { TAGS } from "../../scripts/free-games/tags.mjs";
import en from "../assets/translations/en.json";

const itchPage = (rows: string, extra = "") =>
  `${extra}<div class="game_info_panel_widget base_widget"><table><tbody>${rows}</tbody></table></div>`;
const itchTags = (...names: string[]) =>
  `<tr><td>Tags</td><td>${names.map((name) => `<a href="https://itch.io/games/tag-x">${name}</a>`).join(", ")}</td></tr>`;

describe("what itch.io says about a game", () => {
  it("reads the tags, the Steam link and that no AI was used", () => {
    const html = itchPage(
      `<tr><td>Author</td><td><a href="https://garagemonke.itch.io">Garage Monke</a></td></tr>
       <tr><td>Genre</td><td><a href="#">Role Playing</a></td></tr>
       ${itchTags("Analog Horror", "Horror", "Point &amp; Click")}
       <tr><td>Links</td><td><a href="https://store.steampowered.com/app/5057050/Rulebound/">Steam</a></td></tr>
       <tr><td>Content</td><td><a href="https://itch.io/games/tag-no-ai">No generative AI was used</a></td></tr>`,
    );

    expect(pageDetails("itch.io", html)).toEqual({
      tags: ["rpg", "horror", "pointClick"],
      usesAi: false,
      isMature: null,
      steamAppId: 5057050,
      author: "Garage Monke",
    });
  });

  it("reads an AI disclosure and an adult content warning", () => {
    const html = itchPage(
      "<tr><td>AI Disclosure</td><td>AI Assisted, Graphics</td></tr>",
      '<div class="content_warning_widget base_widget"></div>',
    );

    expect(pageDetails("itch.io", html)).toMatchObject({
      usesAi: true,
      isMature: true,
    });
    expect(pageDetails("itch.io", itchPage(itchTags("Adult")))).toMatchObject({
      usesAi: null,
      isMature: true,
    });
  });

  it("says nothing about a page without the panel", () => {
    expect(pageDetails("itch.io", "<p>Gone</p>")).toEqual({
      tags: [],
      usesAi: null,
      isMature: null,
    });
  });
});

describe("what IndieGala and STOVE say about a game", () => {
  it("reads IndieGala's tags and categories", () => {
    const block = (title: string, body: string) =>
      `<div class="developer-product-contents-aside-block"><div class="developer-product-contents-aside-title x">${title}</div>${body}</div>`;
    const html = `${block("Categories", "<ul><li><i></i>Action</li></ul>")}${block("Tags", "<div><span>#VISUAL NOVEL</span> <span>#INDIE</span></div>")}`;

    expect(pageDetails("IndieGala", html)).toEqual({
      tags: ["visualNovel", "action"],
      isMature: null,
    });
  });

  it("reads STOVE's genres", () => {
    const html =
      '<dl><dd><a href="/en/store/search?genres=1"> Action, </a><a href="/en/store/search?genres=17"> Casual </a></dd></dl>';

    expect(pageDetails("STOVE", html)).toEqual({ tags: ["action", "casual"] });
  });
});

describe("what Steam says about a game", () => {
  const item = (overrides: object) => ({
    success: 1,
    appid: 10,
    tagids: [1667, 492, 122],
    ...overrides,
  });
  const read = (overrides: object) =>
    parseSteamItems({
      response: { store_items: [item(overrides)] },
    }).get(10)?.details;

  it("reads the tags, the disclosure, mature content and reviews", () => {
    expect(
      read({
        extra_details: { content_survey_ai_notes: "Some textures" },
        content_descriptorids: [2, 5],
        reviews: {
          summary_filtered: { review_count: 82, percent_positive: 85 },
        },
      }),
    ).toEqual({
      tags: ["horror", "rpg"],
      usesAi: true,
      isMature: true,
      positivePercent: 85,
    });
  });

  it("doesn't take a missing disclosure for a no, or score a few reviews", () => {
    expect(
      read({
        reviews: {
          summary_filtered: { review_count: 3, percent_positive: 100 },
        },
      }),
    ).toMatchObject({ usesAi: null, isMature: false, positivePercent: null });
  });

  it("fails on an answer it doesn't know", () => {
    expect(() => parseSteamItems({ response: {} })).toThrow("GetItems");
  });
});

describe("finding a game on Steam", () => {
  const app = (id: number, name: string) => ({ type: "app", id, name });

  it("takes the app id from a link or CheapShark's deals", () => {
    expect(steamAppIdIn("https://store.steampowered.com/app/2015240/X/")).toBe(
      2015240,
    );
    expect(steamAppIdIn("https://example.com/app/1")).toBeNull();
    expect(
      steamAppId({ title: "Last Room" }, [
        { title: "Last Room 2", steamAppID: "9" },
        { title: "Last Room", steamAppID: null },
        { title: "LAST ROOM", steamAppID: "1334010" },
      ]),
    ).toBe(1334010);
  });

  it("uses no app when CheapShark has two games with the title", () => {
    const deals = [1, 2].map((id) => ({
      title: "Escape",
      steamAppID: String(id),
    }));

    expect(steamAppId({ title: "Escape" }, deals)).toBeNull();
  });

  it("uses a search result only when one game has exactly that title", () => {
    const search = (...items: object[]) =>
      steamAppIdFromSearch("Bunnyhop", { items });

    expect(search(app(1, "BUNNYHOP"), app(2, "Bunnyhop Demo"))).toBe(1);
    expect(search(app(1, "BunnyHop™!"))).toBe(1);
    expect(search(app(1, "Bunny Hop"))).toBeNull();
    expect(search(app(1, "Bunnyhop"), app(2, "Bunnyhop"))).toBeNull();
    expect(steamAppIdFromSearch("Bunnyhop", null)).toBeNull();
  });
});

describe("whether a Steam app is the same game", () => {
  const app = {
    name: "Escape",
    makers: ["Some Studio"],
    isFree: false,
    regularPrice: null,
    normalPrice: null,
    freeUntil: null,
    parentId: null,
    imageUrl: null,
    details: { tags: [], usesAi: null, isMature: null, positivePercent: null },
  };
  const itch = { title: "Escape", store: "itch.io" };

  it("needs the same title", () => {
    const epic = { title: "Escape 2", store: "Epic Games" };

    expect(isSameGame(epic, undefined, app)).toBe(false);
    expect(isSameGame({ ...epic, title: "ESCAPE" }, undefined, app)).toBe(true);
  });

  it("needs the same maker for an itch.io game that doesn't link to it", () => {
    expect(isSameGame(itch, { author: "some studio" }, app)).toBe(true);
    expect(isSameGame(itch, { author: "Somebody Else" }, app)).toBe(false);
    expect(isSameGame(itch, undefined, app)).toBe(false);
    expect(isSameGame(itch, { steamAppId: 1 }, app)).toBe(true);
  });
});

describe("putting the details together", () => {
  const steam = {
    tags: [],
    usesAi: null,
    isMature: false,
    positivePercent: 90,
  };

  it("keeps a label either store gives", () => {
    expect(
      combineDetails({ tags: ["rpg"], usesAi: true, isMature: true }, steam),
    ).toEqual({
      tags: ["rpg"],
      usesAi: true,
      isMature: true,
      positivePercent: 90,
    });
    expect(combineDetails(undefined, undefined)).toBeUndefined();
  });

  it("keeps the published labels when a lookup failed", () => {
    const published = { ...steam, tags: ["rpg" as const], usesAi: true };

    expect(fillFromPublished(steam, published)).toEqual({
      tags: ["rpg"],
      usesAi: true,
      isMature: false,
      positivePercent: 90,
    });
    expect(fillFromPublished(undefined, published)).toEqual(published);
    expect(fillFromPublished(steam, undefined)).toEqual(steam);
  });

  it("reads them back from the published list", () => {
    expect(
      publishedDetails({
        tags: ["Card Game", "Co-op"],
        usesGenerativeAi: true,
        isMature: null,
        steamPositivePercent: 85,
      }),
    ).toEqual({
      tags: ["cardGame", "coOp"],
      usesAi: true,
      isMature: null,
      positivePercent: 85,
    });
    expect(publishedDetails({ id: "before-this-version" })).toBeUndefined();
  });
});

it("has a name on the page for every tag", () => {
  const names: Record<string, string> = en.FREE_GAMES;

  expect(TAGS.filter(({ key }) => !names[`tag_${key}`])).toEqual([]);
});

describe("the price when CheapShark can't be read", () => {
  const app = (offer?: Record<string, unknown>) =>
    parseSteamItems({
      response: {
        store_items: [
          { success: 1, appid: 1, name: "Game", best_purchase_option: offer },
        ],
      },
    }).get(1);
  const game = { worth: null, isStoreLink: true, store: "Epic Games" };

  it("is Steam's regular price, not a discounted one", () => {
    const discounted = app({
      final_price_in_cents: "199",
      original_price_in_cents: "999",
      discount_pct: 80,
    });
    expect(worthOrSteamPrice(game, discounted)).toBe("$9.99");
    expect(worthOrSteamPrice(game, app({ final_price_in_cents: "1499" }))).toBe(
      "$14.99",
    );
  });

  it("stays the store's own when that is known", () => {
    const steam = app({ final_price_in_cents: "1499" });
    expect(worthOrSteamPrice({ ...game, worth: "$4.99" }, steam)).toBe("$4.99");
  });

  it("stays empty for stores that often charge less than Steam", () => {
    const steam = app({ final_price_in_cents: "2999" });
    for (const store of ["IndieGala", "itch.io"]) {
      expect(worthOrSteamPrice({ ...game, store }, steam)).toBeNull();
    }
  });

  it("stays empty for a key giveaway, a free game and one that isn't on Steam", () => {
    const steam = app({ final_price_in_cents: "1499" });
    expect(
      worthOrSteamPrice({ ...game, isStoreLink: false }, steam),
    ).toBeNull();
    expect(worthOrSteamPrice(game, app())).toBeNull();
    expect(worthOrSteamPrice(game, undefined)).toBeNull();
  });
});
