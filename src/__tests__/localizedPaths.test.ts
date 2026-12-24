import { describe, expect, it } from "vitest";

import {
  LOCALIZED_PATHS,
  localizedPath,
  splitLanguagePath,
} from "../helpers/localizedPaths";
import { getPageMeta, PRERENDER_PATHS } from "../seo/routes";
import { Language } from "../types/enums";

describe("splitLanguagePath", () => {
  it.each([
    ["/pl/free-games", Language.POLISH, "/free-games"],
    [
      "/pt-br/free-game-claimer/",
      Language.PORTUGUESE_BRAZIL,
      "/free-game-claimer",
    ],
    ["/sl", Language.SLOVENIAN, "/"],
    ["/sl/", Language.SLOVENIAN, "/"],
  ])("reads the language of %s", (pathname, urlLanguage, path) => {
    expect(splitLanguagePath(pathname)).toEqual({ urlLanguage, path });
  });

  it.each(["/", "/free-games", "/pl", "/pl/contact", "/xx/free-games", "/slo"])(
    "leaves %s alone",
    (pathname) => {
      expect(splitLanguagePath(pathname)).toEqual({
        urlLanguage: null,
        path: pathname,
      });
    },
  );
});

describe("localizedPath", () => {
  it("adds the language and keeps the query and hash", () => {
    expect(localizedPath("/free-games?a=1#next", Language.THAI)).toBe(
      "/th/free-games?a=1#next",
    );
    expect(localizedPath("/", Language.SLOVENIAN)).toBe("/sl");
  });

  it("leaves pages without that language in English", () => {
    expect(localizedPath("/contact", Language.GERMAN)).toBe("/contact");
    expect(localizedPath("/uninstall", Language.SLOVENIAN)).toBe("/uninstall");
    expect(localizedPath("/free-games", Language.ENGLISH)).toBe("/free-games");
  });
});

describe("localized pages' head", () => {
  it("only localizes pages that exist", () => {
    for (const { path } of LOCALIZED_PATHS) {
      expect(PRERENDER_PATHS).toContain(splitLanguagePath(path).path);
    }
  });

  it("names itself as canonical and lists every version", () => {
    const english = getPageMeta("/free-games");
    const polish = getPageMeta("/free-games", undefined, Language.POLISH);

    expect(polish.canonical).toBe("https://svitspindler.com/pl/free-games");
    expect(polish.alternates).toEqual(english.alternates);
    expect(polish.alternates).toContainEqual({
      hrefLang: "pl",
      href: polish.canonical,
    });
    expect(polish.alternates[0]).toEqual({
      hrefLang: "x-default",
      href: english.canonical,
    });
  });

  it("has no alternates for a page in one language", () => {
    expect(getPageMeta("/uninstall").alternates).toEqual([]);
  });
});
