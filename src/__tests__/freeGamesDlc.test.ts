import { describe, expect, it } from "vitest";

import { parseSteamItems } from "../../scripts/free-games/details.mjs";
import {
  dlcItem,
  isStaleOffer,
  mergeDlc,
} from "../../scripts/free-games/dlc.mjs";
import { toPublicJson } from "../../scripts/free-games/feeds.mjs";
import type { FreeGameCandidate } from "../../scripts/free-games/model.mjs";

const NOW = Date.parse("2026-12-24T12:00:00Z");

function item(overrides: Partial<FreeGameCandidate> = {}): FreeGameCandidate {
  return {
    id: "gp-1",
    title: "Holiday Express",
    store: "Steam",
    isStoreLink: true,
    url: "https://store.steampowered.com/app/222621/The_Holiday_Express/",
    imageUrl: null,
    worth: null,
    platforms: null,
    startsAt: null,
    endsAt: null,
    isEndDateOnly: true,
    addedAt: "2026-12-20T00:00:00.000Z",
    ...overrides,
  };
}

const steamDlc = (overrides: object = {}) => ({
  success: 1,
  appid: 222621,
  name: "The Holiday Express",
  is_free: true,
  tagids: [599],
  related_items: { parent_appid: 24010 },
  best_purchase_option: {
    discount_pct: 100,
    original_price_in_cents: "699",
    final_price_in_cents: "0",
    free_to_keep_ends: 1799085600,
  },
  ...overrides,
});
const baseGame = {
  success: 1,
  appid: 24010,
  name: "Train Simulator Classic ",
  tagids: [599, 1667],
  content_descriptorids: [5],
};
const apps = (...items: object[]) =>
  parseSteamItems({ response: { store_items: items } });

describe("what kind of offer a DLC is", () => {
  it("is discounted when Steam has a normal price", () => {
    expect(dlcItem(item(), apps(steamDlc(), baseGame), null)).toMatchObject({
      title: "The Holiday Express",
      kind: "discount",
      worth: "$6.99",
      baseGame: "Train Simulator Classic",
      endsAt: "2027-01-04T18:00:00.000Z",
      isEndDateOnly: false,
      details: { tags: ["simulation", "horror"], isMature: true },
    });
  });

  it("is always free when Steam sells no version of it", () => {
    const free = steamDlc({ best_purchase_option: undefined });

    expect(dlcItem(item(), apps(free), null)).toMatchObject({
      kind: "always-free",
      worth: null,
      baseGame: null,
    });
  });

  it("is dropped when Steam charges for it again", () => {
    const paid = steamDlc({
      is_free: false,
      best_purchase_option: { discount_pct: 50, original_price_in_cents: 699 },
    });

    expect(dlcItem(item(), apps(paid), null)).toBeNull();
  });

  it("is a code when another site hands it out", () => {
    const code = item({ isStoreLink: false, url: "https://example.com/key" });

    expect(dlcItem(code, apps(), null)).toMatchObject({ kind: "code" });
  });

  it("keeps the published price and labels when Steam can't be read", () => {
    const known = dlcItem(item(), apps(steamDlc(), baseGame), null);
    const published = toPublicJson({
      updatedAt: "2026-12-24T08:00:00.000Z",
      games: [],
      extras: known ? [{ ...known, image: null }] : [],
      past: [],
      failedSources: [],
    }).extras[0];

    expect(published).toMatchObject({ type: "discount", normalPrice: "$6.99" });
    expect(dlcItem(item(), apps(), published)).toMatchObject({
      kind: "discount",
      worth: "$6.99",
      baseGame: "Train Simulator Classic",
      details: { isMature: true },
    });
  });
});

it("stays always free when Steam can't be read", () => {
  const published = { type: "always-free", normalPrice: null };

  expect(dlcItem(item(), apps(), published)).toMatchObject({
    kind: "always-free",
  });
});

describe("the DLC lists", () => {
  it("drops offers without an end date after half a year", () => {
    const old = "2026-05-01T00:00:00.000Z";

    expect(isStaleOffer(item(), NOW)).toBe(false);
    expect(isStaleOffer(item({ addedAt: old }), NOW)).toBe(true);
    expect(
      isStaleOffer(
        item({ addedAt: old, endsAt: "2027-05-27T23:59:59.000Z" }),
        NOW,
      ),
    ).toBe(false);
  });

  it("know the same Steam page under two titles", () => {
    const steam = item({ id: "steam-222621", title: "The Holiday Express" });
    const gamerPower = item({ endsAt: "2027-01-04T23:59:59.000Z" });
    const code = item({ id: "gp-2", url: "https://example.com/key" });

    const merged = mergeDlc([{ ...steam, addedAt: null }], [gamerPower, code]);

    expect(merged.map(({ id }) => id)).toEqual(["steam-222621", "gp-2"]);
    expect(merged[0]).toMatchObject({
      endsAt: "2027-01-04T23:59:59.000Z",
      addedAt: "2026-12-20T00:00:00.000Z",
    });
  });
});
