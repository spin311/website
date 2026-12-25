import { describe, expect, it } from "vitest";

import { withNumbers } from "../helpers/projectNumbers";
import type { ProjectType } from "../types/ComponentTypes";
import { Language } from "../types/enums";

const project: ProjectType = {
  id: 1,
  name: "Extension",
  type: "Extension",
  description: "{users} users, {rating}/5",
  img: { src: "", width: 1, height: 1 },
  website: null,
  stars: 0,
  forks: 0,
  users: 90000,
  rating: 4.9,
  created_at: null,
};

describe("withNumbers", () => {
  it.each([
    [Language.ENGLISH, "90,000 users, 4.9/5"],
    [Language.GERMAN, "90.000 users, 4,9/5"],
    [Language.JAPANESE, "90,000 users, 4.9/5"],
  ])("writes the numbers as %s does", (language, expected) => {
    expect(withNumbers(project, language).description).toBe(expected);
  });

  it("leaves a description without numbers alone", () => {
    const plain = { ...project, description: "A game." };
    expect(withNumbers(plain, Language.ENGLISH)).toEqual(plain);
  });
});
