import type { PublicGame } from "../../../../scripts/discord/pickGames.mjs";

export const NOW = Date.parse("2026-12-31T11:20:00.000Z");

export function publicGame(overrides: Partial<PublicGame> = {}): PublicGame {
  return {
    id: "epic-another-crabs-treasure-643c46",
    title: "Another Crab's Treasure",
    store: "Epic Games",
    type: "store",
    url: "https://store.epicgames.com/p/another-crabs-treasure-643c46",
    image: "https://svitspindler.com/assets/free-games/epic-crab.webp",
    normalPrice: "$29.99",
    devices: null,
    addedAt: "2026-12-30T16:00:00.000Z",
    startsAt: "2026-12-30T16:00:00.000Z",
    endsAt: "2026-12-31T16:00:00.000Z",
    isEndDateOnly: false,
    isMature: false,
    ...overrides,
  };
}

export const publicList = (games: PublicGame[]) => ({
  updatedAt: "2026-12-31T11:16:47.750Z",
  games,
});
