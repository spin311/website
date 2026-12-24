import { describe, expect, it } from "vitest";

import enText from "../assets/translations/en.json";
import slText from "../assets/translations/sl.json";
import type { FreeGame } from "../../scripts/free-games/model.mjs";
import {
  claimLabel,
  endLabel,
  gameState,
  giveawaySite,
  isStale,
  lastDayLabel,
  splitIntoSections,
  startLabel,
  storeFilters,
} from "../components/free-games/schedule";
import { Language } from "../types/enums";

const EN = { text: enText.FREE_GAMES, language: Language.ENGLISH };
const SL = { text: slText.FREE_GAMES, language: Language.SLOVENIAN };
const NOW = Date.parse("2026-12-18T09:00:00Z");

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

describe("a game's state at a given time", () => {
  it("is free now between its start and end", () => {
    expect(
      gameState(
        game({
          startsAt: "2026-12-17T16:00:00Z",
          endsAt: "2026-12-18T16:00:00Z",
        }),
        NOW,
      ),
    ).toBe("now");
    expect(gameState(game({}), NOW)).toBe("now");
  });

  it("is next before its start and ended after its end", () => {
    expect(gameState(game({ startsAt: "2026-12-18T16:00:00Z" }), NOW)).toBe(
      "next",
    );
    expect(gameState(game({ endsAt: "2026-12-18T09:00:00Z" }), NOW)).toBe(
      "ended",
    );
  });
});

describe("sorting the list into the page's sections", () => {
  it("keeps store games in free now and puts other sites' keys in giveaways", () => {
    const sandrock = game({ id: "epic-sandrock", store: "Epic Games" });
    const mystery = game({
      id: "epic-mystery",
      startsAt: "2026-12-18T16:00:00Z",
    });
    const dwarven = game({
      id: "gp-3716",
      isStoreLink: false,
      url: "https://na.alienwarearena.com/ucf/show/2175676",
    });
    const ended = game({
      id: "gp-1",
      isStoreLink: false,
      endsAt: "2026-12-17T23:59:59Z",
    });

    expect(splitIntoSections([sandrock, mystery, dwarven, ended], NOW)).toEqual(
      {
        free: [sandrock],
        openEnded: [],
        upcoming: [mystery],
        giveaways: [dwarven],
      },
    );
  });
});

describe("games without an end date", () => {
  it("get their own section, except from stores whose offers always end", () => {
    const indieGala = game({ id: "gp-3334", store: "IndieGala" });
    const steam = game({ id: "steam-1" });

    expect(splitIntoSections([indieGala, steam], NOW)).toMatchObject({
      free: [steam],
      openEnded: [indieGala],
    });
  });
});

describe("a game's last day", () => {
  it("counts down the hours, then the minutes", () => {
    const at = (endsAt: string) => lastDayLabel(game({ endsAt }), EN, NOW);

    expect(at("2026-12-18T14:30:00Z")).toBe("Ends in 5 hours");
    expect(at("2026-12-18T09:20:00Z")).toBe("Ends in 20 minutes");
    expect(
      lastDayLabel(game({ endsAt: "2026-12-18T14:30:00Z" }), SL, NOW),
    ).toBe("Konec čez 5 ur");
  });

  it("stays silent earlier, later and when only the day is known", () => {
    const today = { endsAt: "2026-12-18T23:59:59Z" };

    expect(
      lastDayLabel(game({ endsAt: "2026-12-19T09:00:00Z" }), EN, NOW),
    ).toBeNull();
    expect(
      lastDayLabel(game({ endsAt: "2026-12-18T08:00:00Z" }), EN, NOW),
    ).toBeNull();
    expect(
      lastDayLabel(game({ ...today, isEndDateOnly: true }), EN, NOW),
    ).toBeNull();
  });
});

describe("whether the list is out of date", () => {
  it("is stale more than 36 hours after its update", () => {
    expect(isStale("2026-12-16T20:59:00Z", NOW)).toBe(true);
    expect(isStale("2026-12-17T09:00:00Z", NOW)).toBe(false);
  });
});

describe("labels", () => {
  it("gives an exact end in the visitor's time zone, and UTC before the page knows it", () => {
    const sandrock = game({ endsAt: "2026-12-18T16:00:00.000Z" });

    expect(endLabel(sandrock, EN, "UTC")).toBe("Ends 18 Dec, 16:00 UTC");
    expect(endLabel(sandrock, EN, "Europe/Ljubljana")).toBe(
      "Ends 18 Dec, 17:00",
    );
  });

  it("gives only the last day when the source has no time", () => {
    const itch = game({
      endsAt: "2026-12-24T23:59:59.000Z",
      isEndDateOnly: true,
    });

    expect(endLabel(itch, EN, "Europe/Ljubljana")).toBe("Free until 24 Dec");
    expect(endLabel(game({}), EN, "UTC")).toBeNull();
  });

  it("doesn't call a giveaway free", () => {
    const dwarven = game({
      isStoreLink: false,
      endsAt: "2026-12-24T23:59:59.000Z",
      isEndDateOnly: true,
    });

    expect(endLabel(dwarven, EN, "UTC")).toBe("Until 24 Dec");
  });

  it("names the giveaway's site by its main domain", () => {
    expect(
      giveawaySite(
        game({ url: "https://na.alienwarearena.com/ucf/show/2175676" }),
      ),
    ).toBe("alienwarearena.com");
    expect(
      giveawaySite(game({ url: "https://www.gamerpower.com/open/a-game" })),
    ).toBe("gamerpower.com");
  });

  it("follows the page's language, dates included", () => {
    const itch = game({
      endsAt: "2026-12-24T23:59:59.000Z",
      isEndDateOnly: true,
    });

    expect(endLabel(itch, SL)).toBe("Brezplačno do 24. dec.");
    expect(claimLabel(itch, "now", SL)).toBe("Prevzemi: Steam");
  });

  it("says when an upcoming game becomes free", () => {
    expect(
      startLabel(
        game({ startsAt: "2026-12-18T16:00:00.000Z" }),
        EN,
        "Europe/Ljubljana",
      ),
    ).toBe("Free from 18 Dec, 17:00");
  });

  it("names the store only when the link goes to it", () => {
    expect(claimLabel(game({ store: "Epic Games" }), "now", EN)).toBe(
      "Claim on Epic Games",
    );
    expect(
      claimLabel(game({ store: "Steam", isStoreLink: false }), "now", EN),
    ).toBe("Open giveaway");
    expect(claimLabel(game({ store: "Epic Games" }), "next", EN)).toBe(
      "Open on Epic Games",
    );
  });
});

describe("the store filter", () => {
  it("counts games per store, the big stores first", () => {
    const games = [
      game({ store: "itch.io" }),
      game({ store: "STOVE" }),
      game({ store: "Epic Games" }),
      game({ store: "itch.io" }),
      game({ store: "Meta" }),
    ];

    expect(storeFilters(games)).toEqual([
      { store: "Epic Games", count: 1 },
      { store: "itch.io", count: 2 },
      { store: "Meta", count: 1 },
      { store: "STOVE", count: 1 },
    ]);
  });
});
