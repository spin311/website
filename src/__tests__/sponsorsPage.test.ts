import { describe, expect, it } from "vitest";

import {
  OPEN_SPONSOR_PLACES,
  REACH,
} from "../components/sponsors/sponsorOffer";
import { SPONSORS } from "../components/sponsors/sponsors";
import { getPageMeta } from "../seo/routes";

describe("/sponsors", () => {
  it("counts the open places out of three", () => {
    expect(OPEN_SPONSOR_PLACES).toBe(3 - SPONSORS.length);
  });

  it("has its own title and only an English version", () => {
    const meta = getPageMeta("/sponsors");

    expect(meta.title).toBe("Sponsor my extensions | Svit Spindler");
    expect(meta.canonical).toBe("https://svitspindler.com/sponsors");
    expect(meta.alternates).toEqual([]);
    expect(meta.noindex).toBe(false);
  });

  it("dates its numbers", () => {
    expect(REACH.period).toMatch(/ 20\d\d$/);
    expect(REACH.checked).toMatch(/ 20\d\d$/);
  });
});
