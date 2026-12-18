import { describe, expect, it } from "vitest";

import {
  downloadImage,
  isAllowedImageHost,
} from "../../scripts/free-games/images.mjs";
import { resolveGiveawayLink } from "../../scripts/free-games/links.mjs";
import { mergeGames } from "../../scripts/free-games/merge.mjs";
import type { FreeGameCandidate } from "../../scripts/free-games/model.mjs";

const NOW = Date.parse("2026-12-18T09:00:00Z");

function game(overrides: Partial<FreeGameCandidate>): FreeGameCandidate {
  return {
    id: "gp-1",
    title: "A Game",
    store: "Steam",
    isStoreLink: false,
    url: "https://www.gamerpower.com/open/a-game",
    imageUrl: null,
    worth: null,
    platforms: null,
    startsAt: null,
    endsAt: null,
    isEndDateOnly: true,
    ...overrides,
  };
}

describe("merging the sources", () => {
  it("keeps the first source's copy of a game listed twice", () => {
    const epic = game({
      id: "epic-sandrock",
      title: "My Time at Sandrock",
      store: "Epic Games",
    });
    const gamerPower = game({ id: "gp-3888", title: "My time at Sandrock!" });

    expect(mergeGames([[epic], [gamerPower]], NOW).map((g) => g.id)).toEqual([
      "epic-sandrock",
    ]);
  });

  it("takes the normal price from a later copy when the first copy has none", () => {
    const epic = game({
      id: "epic-sandrock",
      title: "My Time at Sandrock",
      worth: null,
    });
    const gamerPower = game({
      id: "gp-3888",
      title: "My Time at Sandrock",
      worth: "$39.99",
    });

    expect(mergeGames([[epic], [gamerPower]], NOW)[0]).toMatchObject({
      id: "epic-sandrock",
      worth: "$39.99",
    });
  });

  it("drops games that ended and keeps ones still running", () => {
    const ended = game({ id: "gp-1", endsAt: "2026-12-18T08:59:59.000Z" });
    const running = game({
      id: "gp-2",
      title: "Other",
      endsAt: "2026-12-18T09:00:01.000Z",
    });

    expect(mergeGames([[ended, running]], NOW).map((g) => g.id)).toEqual([
      "gp-2",
    ]);
  });

  it("lists games ending soonest first, then the rest in source order", () => {
    const games = [
      game({ id: "gp-a", title: "A" }),
      game({ id: "gp-b", title: "B", endsAt: "2026-12-30T00:00:00.000Z" }),
      game({ id: "gp-c", title: "C" }),
      game({ id: "gp-d", title: "D", endsAt: "2026-12-20T00:00:00.000Z" }),
    ];

    expect(mergeGames([games], NOW).map((g) => g.id)).toEqual([
      "gp-d",
      "gp-b",
      "gp-a",
      "gp-c",
    ]);
  });
});

describe("following a GamerPower link to the store", () => {
  const redirect = (location: string | null, status = 301) =>
    (() =>
      Promise.resolve(
        new Response(null, {
          status,
          headers: location ? { location } : {},
        }),
      )) as unknown as typeof fetch;

  it("links the store directly when the giveaway is on it", async () => {
    const linked = await resolveGiveawayLink(
      game({ store: "Epic Games" }),
      redirect("https://store.epicgames.com/mobile?lang=en-US"),
    );

    expect(linked).toMatchObject({
      url: "https://store.epicgames.com/mobile?lang=en-US",
      isStoreLink: true,
    });
  });

  it("links a giveaway site directly but doesn't call it the store", async () => {
    const linked = await resolveGiveawayLink(
      game({ store: "Steam" }),
      redirect("https://eu.alienwarearena.com/ucf/show/123"),
    );

    expect(linked).toMatchObject({
      url: "https://eu.alienwarearena.com/ucf/show/123",
      isStoreLink: false,
    });
  });

  it("keeps GamerPower's link when there is no usable redirect", async () => {
    const original = game({});

    expect(await resolveGiveawayLink(original, redirect(null, 200))).toEqual(
      original,
    );
    expect(
      await resolveGiveawayLink(original, redirect("javascript:alert(1)")),
    ).toEqual(original);
    const failing = (() =>
      Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect(await resolveGiveawayLink(original, failing)).toEqual(original);
  });
});

describe("downloading a game's picture", () => {
  const answer = (body: Uint8Array, type: string, status = 200) =>
    (() =>
      Promise.resolve(
        new Response(body, { status, headers: { "content-type": type } }),
      )) as unknown as typeof fetch;

  it("fetches only from the stores' and GamerPower's image hosts", () => {
    expect(
      isAllowedImageHost("https://www.gamerpower.com/offers/1b/a.jpg"),
    ).toBe(true);
    expect(isAllowedImageHost("https://cdn1.epicgames.com/offer/x/y")).toBe(
      true,
    );
    expect(
      isAllowedImageHost(
        "https://shared.akamai.steamstatic.com/store_item_assets/a.jpg",
      ),
    ).toBe(true);
    expect(isAllowedImageHost("https://images.gog-statics.com/a.jpg")).toBe(
      true,
    );
    expect(isAllowedImageHost("https://evil.example/a.jpg")).toBe(false);
    expect(isAllowedImageHost("http://www.gamerpower.com/a.jpg")).toBe(false);
  });

  it("returns the bytes and a file extension for an image", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const image = await downloadImage(
      "https://www.gamerpower.com/offers/1b/a.jpg",
      answer(bytes, "image/jpeg"),
    );

    expect(image?.extension).toBe("jpg");
    expect(Array.from(image?.bytes ?? [])).toEqual([1, 2, 3]);
  });

  it("skips anything that isn't a small image", async () => {
    const url = "https://www.gamerpower.com/offers/1b/a.jpg";

    expect(
      await downloadImage(url, answer(new Uint8Array([1]), "text/html")),
    ).toBeNull();
    expect(
      await downloadImage(url, answer(new Uint8Array([1]), "image/jpeg", 404)),
    ).toBeNull();
    expect(
      await downloadImage(url, answer(new Uint8Array(600_000), "image/jpeg")),
    ).toBeNull();
    expect(
      await downloadImage(
        "https://evil.example/a.jpg",
        answer(new Uint8Array([1]), "image/jpeg"),
      ),
    ).toBeNull();
  });
});
