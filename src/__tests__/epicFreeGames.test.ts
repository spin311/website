import { describe, expect, it } from "vitest";

import type { FreeGame } from "../../scripts/free-games/model.mjs";
import { epicSections } from "../components/free-games/epicGames";
import { ALL_LANGUAGES } from "../helpers/languages";
import { loadTranslations } from "../helpers/translations";
import { getPageMeta, PRERENDER_PATHS } from "../seo/routes";

const NOW = Date.parse("2026-12-25T12:00:00Z");

const game = (id: string, changes: Partial<FreeGame> = {}): FreeGame => ({
  id,
  title: id,
  store: "Epic Games",
  isStoreLink: true,
  url: `https://store.epicgames.com/p/${id}`,
  image: null,
  worth: null,
  platforms: null,
  startsAt: null,
  endsAt: "2026-12-31T00:00:00.000Z",
  isEndDateOnly: false,
  addedAt: null,
  ...changes,
});
const ids = (games: { id: string }[]) => games.map(({ id }) => id);

describe("epicSections", () => {
  it("keeps only games claimed on Epic's own store", () => {
    const { free } = epicSections(
      [
        game("epic"),
        game("steam", { store: "Steam" }),
        game("key", { isStoreLink: false }),
      ],
      [],
      NOW,
    );
    expect(ids(free)).toEqual(["epic"]);
  });

  it("puts games that only run on phones in their own section", () => {
    const { free, phones } = epicSections(
      [
        game("phone", { platforms: "Android, iOS" }),
        game("both", { platforms: "PC, Android" }),
      ],
      [],
      NOW,
    );
    expect(ids(phones)).toEqual(["phone"]);
    expect(ids(free)).toEqual(["both"]);
  });

  it("separates what comes next and drops what has ended", () => {
    const { free, upcoming } = epicSections(
      [
        game("next", { startsAt: "2026-12-25T16:00:00.000Z" }),
        game("over", { endsAt: "2026-12-25T11:00:00.000Z" }),
      ],
      [],
      NOW,
    );
    expect(ids(upcoming)).toEqual(["next"]);
    expect(free).toEqual([]);
  });

  it("lists only Epic's ended games", () => {
    const past = ["Epic Games", "GOG"].map((store) => ({
      title: store,
      store,
      url: "https://example.com/",
      endsAt: "2026-12-20T16:00:00.000Z",
    }));
    expect(epicSections([], past, NOW).past).toEqual([past[0]]);
  });
});

describe("/free-games/epic", () => {
  it("is prerendered with its own indexable head", () => {
    expect(PRERENDER_PATHS).toContain("/free-games/epic");
    const meta = getPageMeta("/free-games/epic");
    expect(meta.canonical).toBe("https://svitspindler.com/free-games/epic");
    expect(meta.noindex).toBe(false);
    expect(meta.title).not.toBe(getPageMeta("/free-games").title);
    expect(meta.alternates).toHaveLength(ALL_LANGUAGES.length + 1);
  });

  it.each(ALL_LANGUAGES)("has a description that fits in %s", async (lang) => {
    const text = await loadTranslations(lang);
    const meta = getPageMeta("/free-games/epic", text, lang);
    expect(meta.description.length).toBeLessThanOrEqual(160);
    expect(meta.title.length).toBeLessThanOrEqual(65);
  });
});
