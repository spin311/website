import { describe, expect, it } from "vitest";

import {
  ALL_LANGUAGES,
  LANGUAGE_NAMES,
  browserLanguages,
  normalizeLanguage,
  numberLocale,
  resolveLanguage,
} from "../helpers/languages";
import { Language } from "../types/enums";

describe("normalizeLanguage", () => {
  it.each([
    ["zh-CN", Language.CHINESE_SIMPLIFIED],
    ["zh-SG", Language.CHINESE_SIMPLIFIED],
    ["zh-Hans", Language.CHINESE_SIMPLIFIED],
    ["zh-Hans-HK", Language.CHINESE_SIMPLIFIED],
    ["zh", Language.CHINESE_SIMPLIFIED],
    ["ZH_cn", Language.CHINESE_SIMPLIFIED],
    ["zh-TW", Language.CHINESE_TRADITIONAL],
    ["zh-HK", Language.CHINESE_TRADITIONAL],
    ["zh-MO", Language.CHINESE_TRADITIONAL],
    ["zh-Hant", Language.CHINESE_TRADITIONAL],
    ["zh-Hant-CN", Language.CHINESE_TRADITIONAL],
    ["zh_tw", Language.CHINESE_TRADITIONAL],
    // Extended language subtags and other regions: the script or region decides
    ["zh-cmn-Hans", Language.CHINESE_SIMPLIFIED],
    ["zh-cmn-Hans-CN", Language.CHINESE_SIMPLIFIED],
    ["zh-cmn", Language.CHINESE_SIMPLIFIED],
    ["zh-MY", Language.CHINESE_SIMPLIFIED],
    ["zh-yue", Language.CHINESE_TRADITIONAL],
    ["zh-yue-HK", Language.CHINESE_TRADITIONAL],
    ["zh-cmn-Hant-TW", Language.CHINESE_TRADITIONAL],
    ["pt", Language.PORTUGUESE_BRAZIL],
    ["pt-PT", Language.PORTUGUESE_BRAZIL],
    ["pt_BR", Language.PORTUGUESE_BRAZIL],
    ["es", Language.SPANISH],
    ["es-419", Language.SPANISH],
    ["es-MX", Language.SPANISH],
    ["fr-CA", Language.FRENCH],
    ["vi", Language.VIETNAMESE],
    ["vi-VN", Language.VIETNAMESE],
    ["pl-PL", Language.POLISH],
    ["it", Language.ITALIAN],
    ["de-AT", Language.GERMAN],
    ["ja-JP", Language.JAPANESE],
    ["th", Language.THAI],
    ["sl", Language.SLOVENIAN],
    ["SL-si", Language.SLOVENIAN],
    ["en", Language.ENGLISH],
    ["en-GB", Language.ENGLISH],
    [" en-US ", Language.ENGLISH],
  ])("maps %j to %s", (tag, expected) => {
    expect(normalizeLanguage(tag)).toBe(expected);
  });

  it.each([
    "nl",
    "nl-NL",
    "eng",
    "english",
    "zh-Latn",
    "zh-Latn-pinyin",
    "constructor",
    "",
    "   ",
    null,
    undefined,
  ])("finds no language in %j", (tag) => {
    expect(normalizeLanguage(tag)).toBeNull();
  });
});

describe("browserLanguages", () => {
  it.each([
    ["/donate", ""],
    ["/donate", "?src=epic-free-games-claim-popup&lang=zh-CN"],
    ["/donate/", ""],
    ["/uninstall", "?extension=Free%20Game%20Claimer&v=4.1.0"],
    ["/free-games/email", ""],
    ["/free-game-claimer", "?welcome=1"],
    ["/microsoft-automatic-rewards", "?welcome=1&lang=pt-BR"],
    ["/prolific-studies-notifier/", "?welcome=yes"],
  ])("follows any browser language on %s%s", (pathname, search) => {
    expect(browserLanguages(pathname, search)).toEqual(ALL_LANGUAGES);
  });

  it.each([
    ["/", ""],
    ["/", "?welcome=1"],
    ["/contact", ""],
    ["/free-game-claimer", ""],
    ["/free-game-claimer", "?welcome="],
    ["/microsoft-automatic-rewards/mobile/privacy", "?welcome=1"],
    ["/page-that-does-not-exist", ""],
  ])("follows only a Slovenian browser on %s%s", (pathname, search) => {
    expect(browserLanguages(pathname, search)).toEqual([
      Language.ENGLISH,
      Language.SLOVENIAN,
    ]);
  });

  it("lists the languages in menu order, each with its own name", () => {
    expect(ALL_LANGUAGES.map((language) => LANGUAGE_NAMES[language])).toEqual([
      "English",
      "Slovenščina",
      "Español",
      "Français",
      "Português (Brasil)",
      "Tiếng Việt",
      "简体中文",
      "繁體中文",
      "Polski",
      "Italiano",
      "Deutsch",
      "日本語",
      "ไทย",
    ]);
  });
});

describe("resolveLanguage", () => {
  const donate = { pathname: "/donate", search: "" };
  const home = { pathname: "/", search: "" };

  it("puts the saved choice before the URL and the browser", () => {
    expect(
      resolveLanguage({
        ...donate,
        saved: Language.FRENCH,
        urlHint: "zh-CN",
        browser: ["vi-VN"],
      }),
    ).toBe(Language.FRENCH);
  });

  it("puts the URL's own language before everything", () => {
    const inputs = {
      saved: Language.SLOVENIAN,
      urlHint: "fr",
      browser: ["en-US"],
    };
    expect(
      resolveLanguage({ pathname: "/pl/free-games", search: "", ...inputs }),
    ).toBe(Language.POLISH);
  });

  it("doesn't switch an English URL to a language with its own URL", () => {
    expect(
      resolveLanguage({
        pathname: "/free-games",
        search: "",
        saved: null,
        urlHint: null,
        browser: ["pl-PL"],
      }),
    ).toBe(Language.ENGLISH);
  });

  it("puts the URL hint before the browser", () => {
    expect(
      resolveLanguage({
        ...donate,
        saved: null,
        urlHint: "pt-BR",
        browser: ["vi-VN"],
      }),
    ).toBe(Language.PORTUGUESE_BRAZIL);
  });

  it("takes the browser's languages in order, skipping unknown ones", () => {
    expect(
      resolveLanguage({
        ...donate,
        saved: null,
        urlHint: null,
        browser: ["nl-NL", "vi-VN", "fr"],
      }),
    ).toBe(Language.VIETNAMESE);
  });

  it("follows a saved choice or the URL hint on every page", () => {
    const inputs = { ...home, browser: ["sl-SI"] };
    expect(
      resolveLanguage({
        ...inputs,
        saved: Language.CHINESE_SIMPLIFIED,
        urlHint: "fr",
      }),
    ).toBe(Language.CHINESE_SIMPLIFIED);
    expect(resolveLanguage({ ...inputs, saved: null, urlHint: "fr" })).toBe(
      Language.FRENCH,
    );
  });

  it("skips browser languages the page doesn't switch to", () => {
    expect(
      resolveLanguage({
        ...home,
        saved: null,
        urlHint: "xx",
        browser: ["de", "sl-SI"],
      }),
    ).toBe(Language.SLOVENIAN);
  });

  it("ends in English when nothing matches", () => {
    expect(
      resolveLanguage({
        ...donate,
        saved: null,
        urlHint: "xx",
        browser: ["nl-NL"],
      }),
    ).toBe(Language.ENGLISH);
    expect(
      resolveLanguage({ ...home, saved: null, urlHint: null, browser: [] }),
    ).toBe(Language.ENGLISH);
  });

  it("keeps a saved English choice over a Slovenian browser", () => {
    expect(
      resolveLanguage({
        ...home,
        saved: Language.ENGLISH,
        urlHint: null,
        browser: ["sl-SI"],
      }),
    ).toBe(Language.ENGLISH);
  });

  it("gives a Slovenian browser Slovenian on every page", () => {
    for (const view of [home, donate]) {
      expect(
        resolveLanguage({
          ...view,
          saved: null,
          urlHint: null,
          browser: ["sl"],
        }),
      ).toBe(Language.SLOVENIAN);
    }
  });

  it("reads the welcome view's languages from the search", () => {
    const welcome = { pathname: "/free-game-claimer", search: "?welcome=1" };
    const full = { pathname: "/free-game-claimer", search: "" };
    const inputs = { saved: null, urlHint: null, browser: ["es-419"] };
    expect(resolveLanguage({ ...welcome, ...inputs })).toBe(Language.SPANISH);
    expect(resolveLanguage({ ...full, ...inputs })).toBe(Language.ENGLISH);
  });
});

describe("numberLocale", () => {
  it.each([
    [Language.ENGLISH, "en-US"],
    [Language.SLOVENIAN, "sl-SI"],
    [Language.PORTUGUESE_BRAZIL, "pt-BR"],
    [Language.CHINESE_TRADITIONAL, "zh-TW"],
  ])("formats %s numbers as %s", (language, locale) => {
    expect(numberLocale(language)).toBe(locale);
  });
});
