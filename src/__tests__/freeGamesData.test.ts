import { describe, expect, it } from "vitest";

import { toPublicJson, toRss } from "../../scripts/free-games/feeds.mjs";
import { recentlyEnded } from "../../scripts/free-games/history.mjs";
import { mergeGames } from "../../scripts/free-games/merge.mjs";
import type {
  FreeGame,
  FreeGameCandidate,
  FreeGamesData,
} from "../../scripts/free-games/model.mjs";
import {
  normalPrice,
  publishedPrice,
} from "../../scripts/free-games/prices.mjs";
import { needsRebuild } from "../../scripts/free-games/rebuild.mjs";
import { shareImage } from "../../scripts/free-games/shareImage.mjs";
import { applyStorePage } from "../../scripts/free-games/storePage.mjs";

const NOW = Date.parse("2026-12-24T09:00:00Z");

function candidate(
  overrides: Partial<FreeGameCandidate> = {},
): FreeGameCandidate {
  return {
    id: "gp-1",
    title: "Rulebound",
    store: "itch.io",
    isStoreLink: true,
    url: "https://garagemonke.itch.io/rulebound",
    imageUrl: null,
    worth: null,
    platforms: null,
    startsAt: null,
    endsAt: "2026-12-31T23:59:59.000Z",
    isEndDateOnly: true,
    addedAt: null,
    ...overrides,
  };
}

function game(overrides: Partial<FreeGame> = {}): FreeGame {
  return {
    ...candidate(),
    image: "/assets/free-games/gp-1.webp",
    ...overrides,
  };
}

const productPage = (offer: object, body = "") =>
  `<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>
   <script type="application/ld+json">${JSON.stringify({ "@type": "Product", offers: offer })}</script>${body}`;

describe("reading a game's own store page", () => {
  it("takes itch.io's normal price and exact end", () => {
    const html = productPage(
      { price: "0.00", priceValidUntil: "2026-12-31T17:00:00Z" },
      '<span class="dollars original_price">$1.00</span>',
    );

    expect(applyStorePage(candidate(), html, NOW)).toMatchObject({
      worth: "$1.00",
      endsAt: "2026-12-31T17:00:00.000Z",
      isEndDateOnly: false,
    });
  });

  it("drops a game its store sells again", () => {
    const stove = candidate({ store: "STOVE" });

    expect(applyStorePage(stove, productPage({ price: 2.55 }), NOW)).toBeNull();
    expect(applyStorePage(stove, productPage({ price: 0 }), NOW)).toEqual(
      stove,
    );
  });

  it("keeps the game as it was when the page has no readable offer", () => {
    const original = candidate();
    const broken = '<script type="application/ld+json">{oops</script>';

    expect(applyStorePage(original, "<html></html>", NOW)).toEqual(original);
    expect(applyStorePage(original, broken, NOW)).toEqual(original);
    expect(applyStorePage(original, productPage({ price: "" }), NOW)).toEqual(
      original,
    );
  });

  it("ignores an end that has already passed", () => {
    const html = productPage({
      price: "0.00",
      priceValidUntil: "2026-12-01T00:00:00Z",
    });

    expect(applyStorePage(candidate(), html, NOW)).toEqual(candidate());
  });
});

describe("the normal price from CheapShark", () => {
  it("stays as published when the lookup fails", () => {
    const published = { games: [{ id: "gp-1", normalPrice: "$29.99" }] };

    expect(publishedPrice({ id: "gp-1" }, published)).toBe("$29.99");
    expect(publishedPrice({ id: "gp-2" }, published)).toBeNull();
    expect(publishedPrice({ id: "gp-1" }, null)).toBeNull();
  });

  const deals = [
    { storeID: "15", title: "Fortune Seller", normalPrice: "9.99" },
    { storeID: "1", title: "Fortune Seller", normalPrice: "7.99" },
    { storeID: "25", title: "Fortune Seller", normalPrice: "6.99" },
    { storeID: "25", title: "Fortune Seller 2", normalPrice: "59.99" },
  ];

  it("prefers the game's own store, then Steam", () => {
    const named = { title: "Fortune seller", store: "Epic Games" };

    expect(normalPrice(named, deals)).toBe("$6.99");
    expect(normalPrice({ ...named, store: "STOVE" }, deals)).toBe("$7.99");
  });

  it("gives no price for another game, a free game or a bad answer", () => {
    expect(normalPrice({ title: "Other", store: "Steam" }, deals)).toBeNull();
    expect(
      normalPrice({ title: "Free", store: "Steam" }, [
        { storeID: "1", title: "Free", normalPrice: "0.00" },
      ]),
    ).toBeNull();
    expect(
      normalPrice({ title: "Free", store: "Steam" }, { error: 1 }),
    ).toBeNull();
  });
});

describe("merging a game's details", () => {
  it("fills in the end and the date added from a later copy", () => {
    const steam = candidate({ id: "steam-1", store: "Steam", endsAt: null });
    const gamerPower = candidate({
      store: "Steam",
      addedAt: "2026-12-20T10:00:00.000Z",
    });

    expect(mergeGames([[steam], [gamerPower]], NOW)[0]).toMatchObject({
      id: "steam-1",
      endsAt: "2026-12-31T23:59:59.000Z",
      isEndDateOnly: true,
      addedAt: "2026-12-20T10:00:00.000Z",
    });
  });
});

it("doesn't take a key giveaway's end for the store's own offer", () => {
  const steam = candidate({ store: "Steam", endsAt: null });
  const giveaway = candidate({ store: "Steam", isStoreLink: false });

  expect(mergeGames([[steam], [giveaway]], NOW)[0].endsAt).toBeNull();
});

const data = (overrides: Partial<FreeGamesData> = {}): FreeGamesData => ({
  updatedAt: "2026-12-24T08:00:00.000Z",
  games: [game()],
  extras: [],
  past: [],
  failedSources: [],
  ...overrides,
});

describe("the share image", () => {
  it("skips pictures that can't be read", async () => {
    const base = "scripts/og/free-games-base.png";
    const image = await shareImage(base, ["package.json", "missing.webp"]);

    expect(image.length).toBeGreaterThan(0);
  });
});

describe("the history of ended games", () => {
  const ended = {
    title: "Fortune Seller",
    store: "Epic Games",
    url: "https://store.epicgames.com/en-US/p/fortune-seller",
    endsAt: "2026-12-23T16:00:00.000Z",
  };

  it("moves games that ended since the last update to the top", () => {
    const older = {
      ...ended,
      title: "Older",
      endsAt: "2026-12-20T16:00:00.000Z",
    };
    const previous = {
      games: [{ ...ended, type: "store" }, toPublicJson(data()).games[0]],
      recentlyEnded: [older],
    };

    expect(
      recentlyEnded(previous, [], NOW).map((entry) => entry.title),
    ).toEqual(["Fortune Seller", "Older"]);
  });

  it("leaves out giveaways, games free again, repeats and old entries", () => {
    const previous = {
      games: [
        { ...ended, title: "Key", type: "giveaway" },
        { ...ended, title: "Again", type: "store" },
        { ...ended, type: "store" },
      ],
      recentlyEnded: [
        ended,
        { ...ended, title: "Old", endsAt: "2026-08-01T00:00:00.000Z" },
      ],
    };
    const again = game({ title: "Again", store: "Epic Games" });

    expect(
      recentlyEnded(previous, [again], NOW).map((entry) => entry.title),
    ).toEqual(["Fortune Seller"]);
  });

  it("links an ended game's own page, not the banner it was claimed from", () => {
    const pageUrl = "https://www.gog.com/en/game/memoria";
    const ended = {
      type: "store",
      title: "Memoria",
      store: "GOG",
      url: "https://www.gog.com/en/#giveaway",
      pageUrl,
      endsAt: new Date(NOW - 60_000).toISOString(),
    };

    expect(recentlyEnded({ games: [ended] }, [], NOW)[0].url).toBe(pageUrl);
  });

  it("starts empty and skips entries it can't trust", () => {
    const unsafe = { ...ended, type: "store", url: "javascript:alert(1)" };

    expect(recentlyEnded(null, [], NOW)).toEqual([]);
    expect(recentlyEnded({ games: [unsafe, null] }, [], NOW)).toEqual([]);
  });
});

describe("deciding whether to rebuild", () => {
  const published = toPublicJson(data({ games: [game({ id: "epic-a" })] }));

  it("rebuilds when Epic has a game the page lacks", () => {
    expect(needsRebuild(published, ["epic-b"], NOW)).toBe(true);
    expect(needsRebuild(published, ["epic-a"], NOW)).toBe(false);
  });

  it("rebuilds when a game listed as upcoming becomes free", () => {
    const upcoming = game({ id: "epic-b", startsAt: "2026-12-24T08:30:00Z" });
    const list = toPublicJson(data({ games: [upcoming] }));

    expect(needsRebuild(list, ["epic-b"], NOW)).toBe(true);
  });

  it("rebuilds when the list is more than ten hours old", () => {
    const later = NOW + 10 * 60 * 60 * 1000;

    expect(needsRebuild(published, ["epic-a"], later)).toBe(true);
  });

  it("asks only every six hours while builds keep failing", () => {
    const nextDay = (time: string) => Date.parse(`2026-12-26T${time}:00Z`);

    expect(needsRebuild(published, [], nextDay("12:05"))).toBe(true);
    expect(needsRebuild(published, [], nextDay("13:05"))).toBe(false);
    expect(needsRebuild({}, [], nextDay("13:05"))).toBe(false);
  });
});

describe("the feeds", () => {
  it("gives full addresses and says what kind of offer it is", () => {
    const json = toPublicJson(
      data({ games: [game(), game({ id: "gp-2", isStoreLink: false })] }),
    );

    expect(json.page).toBe("https://svitspindler.com/free-games");
    expect(json.games[0]).toMatchObject({
      type: "store",
      image: "https://svitspindler.com/assets/free-games/gp-1.webp",
      isEndDateOnly: true,
    });
    expect(json.games[1].type).toBe("giveaway");
  });

  it("escapes titles and links in the RSS feed, newest first", () => {
    const rss = toRss(
      data({
        games: [
          game({ title: "Old", addedAt: "2026-12-01T00:00:00.000Z" }),
          game({
            title: "Cats & <Dogs>\u0003",
            url: "https://a.itch.io/x?a=1&b=2",
            addedAt: "2026-12-20T00:00:00.000Z",
          }),
        ],
      }),
    );

    expect(rss).toContain("Cats &amp; &lt;Dogs&gt;");
    expect(rss).toContain("https://a.itch.io/x?a=1&amp;b=2");
    expect(rss.indexOf("Cats")).toBeLessThan(rss.indexOf("Old"));
  });
});
