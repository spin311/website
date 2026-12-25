import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { movedIndex, typedIndex } from "../components/sidebar-buttons/listKeys";
import { ALL_LANGUAGES } from "../helpers/languages";

describe("language menu", () => {
  it.each(ALL_LANGUAGES)("has a flag for %s", (language) => {
    expect(existsSync(`public/assets/flags/${language}.svg`)).toBe(true);
  });
});

describe("movedIndex", () => {
  it.each([
    ["ArrowDown", 1, 2],
    ["ArrowDown", 4, 4],
    ["ArrowUp", 1, 0],
    ["ArrowUp", 0, 0],
    ["Home", 3, 0],
    ["End", 1, 4],
  ])("%s from %i goes to %i", (key, index, expected) => {
    expect(movedIndex(key, index, 5)).toBe(expected);
  });

  it("ignores other keys", () => {
    expect(movedIndex("Tab", 1, 5)).toBeNull();
  });
});

describe("typedIndex", () => {
  const names = ["English", "Español", "Deutsch"];

  it("goes round the names that start with the letter", () => {
    expect(typedIndex("e", 0, names)).toBe(1);
    expect(typedIndex("E", 1, names)).toBe(0);
  });

  it("finds nothing for other letters, spaces and named keys", () => {
    expect(typedIndex("x", 0, names)).toBeNull();
    expect(typedIndex(" ", 0, names)).toBeNull();
    expect(typedIndex("Enter", 0, names)).toBeNull();
  });
});
