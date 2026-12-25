import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ALL_LANGUAGES } from "../helpers/languages";
import {
  MAX_SPONSORS,
  orderForDay,
  SPONSORS,
} from "../components/sponsors/sponsors";

const DAY_MS = 86_400_000;

describe("sponsors", () => {
  it("never has more sponsors than places", () => {
    expect(SPONSORS.length).toBeLessThanOrEqual(MAX_SPONSORS);
  });

  it.each(SPONSORS)("$name has a link, its line and both logos", (sponsor) => {
    expect(sponsor.url).toMatch(/^https:\/\/\S+$/);
    for (const language of ALL_LANGUAGES) {
      expect(sponsor.line[language], language).toBeTruthy();
    }
    for (const logo of [sponsor.logo, sponsor.logoDark]) {
      expect(existsSync(`public/assets/images/${logo}`)).toBe(true);
    }
  });
});

describe("orderForDay", () => {
  it("gives every sponsor every position once in as many days as there are sponsors", () => {
    const names = ["a", "b", "c"];
    const days = names.map((_, day) => orderForDay(names, day * DAY_MS));

    for (const position of names.keys()) {
      expect(days.map((order) => order[position]).sort()).toEqual(names);
    }
  });

  it("keeps one order for the whole day", () => {
    const names = ["a", "b", "c"];
    expect(orderForDay(names, DAY_MS)).toEqual(
      orderForDay(names, 2 * DAY_MS - 1),
    );
  });

  it("handles no sponsors", () => {
    expect(orderForDay([], DAY_MS)).toEqual([]);
  });
});
