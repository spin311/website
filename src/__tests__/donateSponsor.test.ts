import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EXTENSION_LANGUAGES } from "../helpers/languages";
import { CURRENT_SPONSOR } from "../components/extensions/donate/sponsor";

describe.runIf(CURRENT_SPONSOR)("current sponsor", () => {
  it("links straight to the sponsor over https", () => {
    expect(CURRENT_SPONSOR?.url).toMatch(/^https:\/\/\S+$/);
  });

  it("has its line in every language of the donate page", () => {
    for (const language of EXTENSION_LANGUAGES) {
      expect(CURRENT_SPONSOR?.line[language], language).toBeTruthy();
    }
  });

  it("has a logo file for the light and the dark theme", () => {
    for (const logo of [CURRENT_SPONSOR?.logo, CURRENT_SPONSOR?.logoDark]) {
      expect(existsSync(`public/assets/images/${logo}`)).toBe(true);
    }
  });
});
