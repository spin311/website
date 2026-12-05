import { describe, expect, it } from "vitest";

import enText from "../assets/translations/en.json";
import slText from "../assets/translations/sl.json";
import { getPageMeta, PRERENDER_PATHS, type Translations } from "../seo/routes";

describe("the privacy policy route", () => {
  it("is prerendered", () => {
    expect(PRERENDER_PATHS).toContain("/privacy");
  });

  it("has its own indexable head, not the not-found page's", () => {
    const meta = getPageMeta("/privacy");

    expect(meta.path).toBe("/privacy");
    expect(meta.canonical).toBe("https://svitspindler.com/privacy");
    expect(meta.noindex).toBe(false);
    expect(meta.title).toBe(enText.PRIVACY.meta_title);
    expect(meta.description).toBe(enText.PRIVACY.meta_description);
  });

  it("follows the page's language", () => {
    const meta = getPageMeta("/privacy", slText as Translations);

    expect(meta.title).toBe(slText.PRIVACY.meta_title);
    expect(meta.title).not.toBe(enText.PRIVACY.meta_title);
  });
});
