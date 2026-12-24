import { describe, expect, it } from "vitest";

import { getPageMeta, PRERENDER_PATHS } from "../seo/routes";

describe("the free games route", () => {
  it("is prerendered", () => {
    expect(PRERENDER_PATHS).toContain("/free-games");
  });

  it("has its own indexable head", () => {
    const meta = getPageMeta("/free-games");

    expect(meta.path).toBe("/free-games");
    expect(meta.canonical).toBe("https://svitspindler.com/free-games");
    expect(meta.noindex).toBe(false);
    expect(meta.image.url).toBe(
      "https://svitspindler.com/assets/free-games/share.jpg",
    );
    expect(meta.title).toMatch(/^Free Games Right Now/);
    expect(meta.description.length).toBeLessThanOrEqual(160);
  });
});
