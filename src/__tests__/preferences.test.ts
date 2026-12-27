import { afterEach, describe, expect, it, vi } from "vitest";

import {
  canHydratePrerenderedHtml,
  localizedLanding,
  readBrowserLanguages,
  readSavedLanguage,
  saveLanguageChoice,
  visitLanguage,
} from "../helpers/preferences";
import { Language } from "../types/enums";

/** A localStorage stand-in holding `entries`. */
function fakeStorage(entries: Record<string, string> = {}) {
  const data = new Map(Object.entries(entries));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

/** Runs the helpers as in a browser with this storage and these languages. */
function stubBrowser(
  entries: Record<string, string>,
  languages: string[],
  language = languages[0] ?? "",
) {
  vi.stubGlobal("window", {
    localStorage: fakeStorage(entries),
    navigator: { languages, language },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readSavedLanguage", () => {
  const read = (entries: Record<string, string>) =>
    readSavedLanguage((key) => entries[key] ?? null);

  it("returns the saved choice", () => {
    expect(read({ languageChoice: "zh-TW" })).toBe(
      Language.CHINESE_TRADITIONAL,
    );
    expect(read({ languageChoice: "en", language: "sl" })).toBe(
      Language.ENGLISH,
    );
  });

  it("honours a legacy Slovenian value", () => {
    expect(read({ language: "sl" })).toBe(Language.SLOVENIAN);
    expect(read({ languageChoice: "xx", language: "sl" })).toBe(
      Language.SLOVENIAN,
    );
  });

  it("ignores a legacy English value: the old provider wrote it on every visit", () => {
    expect(read({ language: "en" })).toBeNull();
  });

  it("returns null when nothing valid is saved", () => {
    expect(read({})).toBeNull();
    expect(read({ languageChoice: "klingon" })).toBeNull();
  });

  it("reads nothing on the server", () => {
    expect(readSavedLanguage()).toBeNull();
  });
});

describe("saveLanguageChoice", () => {
  it("writes the new key and removes the legacy one", () => {
    const storage = fakeStorage({ language: "en" });
    saveLanguageChoice(Language.FRENCH, storage);
    expect(Object.fromEntries(storage.data)).toEqual({ languageChoice: "fr" });
  });

  it("does not throw when storage is blocked", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocked = {
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {},
    };
    expect(() => saveLanguageChoice(Language.SPANISH, blocked)).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("readBrowserLanguages", () => {
  it("reads nothing on the server, even where Node has a navigator", () => {
    expect(readBrowserLanguages()).toEqual([]);
  });

  it("returns navigator.languages", () => {
    stubBrowser({}, ["sl-SI", "en"]);
    expect(readBrowserLanguages()).toEqual(["sl-SI", "en"]);
  });

  it("falls back to navigator.language", () => {
    stubBrowser({}, [], "vi-VN");
    expect(readBrowserLanguages()).toEqual(["vi-VN"]);
  });
});

describe("visitLanguage", () => {
  it("is English on the server", () => {
    expect(visitLanguage("/donate", "")).toBe(Language.ENGLISH);
  });

  it("follows the URL hint, then the browser", () => {
    stubBrowser({}, ["fr-FR"]);
    expect(visitLanguage("/donate", "?lang=zh-CN")).toBe(
      Language.CHINESE_SIMPLIFIED,
    );
    expect(visitLanguage("/donate", "")).toBe(Language.FRENCH);
    expect(visitLanguage("/", "")).toBe(Language.ENGLISH);
  });
});

describe("localizedLanding", () => {
  it.each([
    ["/free-games", "?lang=pl", "", "/pl/free-games"],
    ["/free-games", "?lang=es-419", "", "/es/free-games"],
    [
      "/free-game-claimer",
      "?lang=pt-BR",
      "#setup",
      "/pt-br/free-game-claimer#setup",
    ],
    [
      "/free-game-claimer",
      "?lang=de",
      "#epic-sign-in",
      "/de/free-game-claimer#epic-sign-in",
    ],
    [
      "/free-game-claimer",
      "?welcome=1&lang=ja",
      "#setup",
      "/ja/free-game-claimer?welcome=1#setup",
    ],
    [
      "/free-game-claimer",
      "?lang=sl",
      "#whats-new",
      "/sl/free-game-claimer#whats-new",
    ],
    [
      "/free-game-claimer",
      "?lang=pl",
      "#whats-new",
      "/pl/free-game-claimer#whats-new",
    ],
    ["/donate", "?src=x&lang=sl", "", "/sl/donate?src=x"],
    ["/donate", "?lang=zh-HK", "", "/zh-tw/donate"],
    ["/contact", "?lang=pl", "", "/pl/contact"],
    ["/", "?lang=de", "", "/de"],
  ])("opens %s%s%s at %s", (pathname, search, hash, expected) => {
    expect(localizedLanding(pathname, search, hash)).toBe(expected);
  });

  it.each([
    ["/free-games", "", ""],
    ["/free-games", "?lang=en-US", ""],
    ["/free-games", "?lang=xx", ""],
    ["/uninstall", "?lang=es", ""],
    ["/pl/free-games", "?lang=de", ""],
  ])("stays on %s%s%s", (pathname, search, hash) => {
    expect(localizedLanding(pathname, search, hash)).toBeNull();
  });

  it("puts the language picked in the menu before the link's", () => {
    stubBrowser({ languageChoice: "en" }, ["pl-PL"]);
    expect(localizedLanding("/free-games", "?lang=pl", "")).toBeNull();
    stubBrowser({ languageChoice: "de" }, ["pl-PL"]);
    expect(localizedLanding("/free-games", "?lang=pl", "")).toBe(
      "/de/free-games",
    );
  });
});

describe("canHydratePrerenderedHtml", () => {
  it("hydrates the default visit", () => {
    expect(canHydratePrerenderedHtml("/", "")).toBe(true);
    expect(canHydratePrerenderedHtml("/donate", "?lang=en")).toBe(true);
    expect(
      canHydratePrerenderedHtml("/uninstall", "?extension=X&lang=en-US"),
    ).toBe(true);
  });

  it("hydrates when the hint is a language the site does not have", () => {
    expect(canHydratePrerenderedHtml("/", "?lang=nl")).toBe(true);
  });

  it("does not hydrate a visit in another language", () => {
    expect(canHydratePrerenderedHtml("/", "?lang=sl")).toBe(false);
    expect(canHydratePrerenderedHtml("/donate", "?lang=zh-CN")).toBe(false);
    expect(canHydratePrerenderedHtml("/uninstall", "?lang=es-419")).toBe(false);
  });

  it("hydrates a page in its URL's language, whatever the browser's", () => {
    stubBrowser({ languageChoice: "sl" }, ["en-US"]);
    expect(canHydratePrerenderedHtml("/pl/free-games", "")).toBe(true);
    expect(canHydratePrerenderedHtml("/sl", "")).toBe(true);
  });

  it("does not hydrate for a Slovenian browser", () => {
    stubBrowser({}, ["sl-SI", "en"]);
    expect(canHydratePrerenderedHtml("/", "")).toBe(false);
  });

  it("hydrates for a German browser", () => {
    stubBrowser({}, ["de-DE", "de"]);
    expect(canHydratePrerenderedHtml("/", "")).toBe(true);
  });

  it("hydrates despite a legacy stored English value", () => {
    stubBrowser({ language: "en" }, ["en-US"]);
    expect(canHydratePrerenderedHtml("/", "")).toBe(true);
  });

  it("does not hydrate for a saved Slovenian choice", () => {
    stubBrowser({ language: "sl" }, ["en-US"]);
    expect(canHydratePrerenderedHtml("/", "")).toBe(false);
    stubBrowser({ languageChoice: "sl" }, ["en-US"]);
    expect(canHydratePrerenderedHtml("/", "")).toBe(false);
  });

  it("keeps its other rules", () => {
    expect(canHydratePrerenderedHtml("/donate", "?thanks=1")).toBe(false);
    expect(canHydratePrerenderedHtml("/free-game-claimer", "?welcome=1")).toBe(
      false,
    );
    stubBrowser({ websiteFormInputs: "{}" }, ["en-US"]);
    const form = "/microsoft-automatic-rewards/mobile/website";
    expect(canHydratePrerenderedHtml(form, "")).toBe(false);
    expect(canHydratePrerenderedHtml(`/de${form}`, "")).toBe(false);
    stubBrowser({ darkMode: "true" }, ["en-US"]);
    expect(canHydratePrerenderedHtml("/", "")).toBe(false);
  });
});
