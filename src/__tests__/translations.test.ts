import { describe, expect, it } from "vitest";

import enText from "../assets/translations/en.json";
import {
  loadTranslations,
  loadedTranslations,
  withEnglishFallback,
} from "../helpers/translations";
import { Language } from "../types/enums";

const english = {
  GENERAL: { home: "Home", donate: "Donate" },
  DONATE: { users: "{users} users", title: "Support my extensions" },
};

describe("withEnglishFallback", () => {
  it("returns English for an empty file", () => {
    expect(withEnglishFallback(english, {})).toEqual(english);
  });

  it("replaces only the keys the file has", () => {
    const text = withEnglishFallback(english, {
      DONATE: { title: "Apoya mis extensiones" },
    });
    expect(text).toEqual({
      GENERAL: { home: "Home", donate: "Donate" },
      DONATE: { users: "{users} users", title: "Apoya mis extensiones" },
    });
  });

  it("never shows a blank or non-text value", () => {
    const text = withEnglishFallback(english, {
      GENERAL: { home: "", donate: "   " },
      DONATE: { users: 42, title: null },
    });
    expect(text).toEqual(english);
  });

  it("drops groups and keys English does not have", () => {
    const text = withEnglishFallback(english, {
      GENERAL: { home: "Inicio", extra: "x" },
      STRAY: { key: "y" },
    });
    expect(text).toEqual({
      GENERAL: { home: "Inicio", donate: "Donate" },
      DONATE: english.DONATE,
    });
  });

  it("ignores a file that is not an object", () => {
    expect(withEnglishFallback(english, ["x"])).toEqual(english);
    expect(withEnglishFallback(english, null)).toEqual(english);
    expect(withEnglishFallback(english, { GENERAL: "x" })).toEqual(english);
  });

  it("does not change its inputs", () => {
    const partial = { GENERAL: { home: "Accueil" } };
    const englishCopy = structuredClone(english);
    const partialCopy = structuredClone(partial);
    withEnglishFallback(english, partial);
    expect(english).toEqual(englishCopy);
    expect(partial).toEqual(partialCopy);
  });
});

describe("loadTranslations", () => {
  it("has English and Slovenian without loading", () => {
    expect(loadedTranslations(Language.ENGLISH)).toBe(enText);
    expect(loadedTranslations(Language.SLOVENIAN)).toBeDefined();
  });

  it("loads a partial language with every English key filled in", async () => {
    expect(loadedTranslations(Language.FRENCH)).toBeUndefined();
    const text = await loadTranslations(Language.FRENCH);
    expect(loadedTranslations(Language.FRENCH)).toBe(text);
    for (const [group, keys] of Object.entries(enText)) {
      for (const key of Object.keys(keys)) {
        expect(text[group]?.[key], `${group}.${key}`).toBeTruthy();
      }
    }
  });
});
