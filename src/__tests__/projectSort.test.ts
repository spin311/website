import { describe, expect, it } from "vitest";

import { NO_SORT, sortProjects } from "../helpers/projectSort";
import { ProjectType } from "../types/ComponentTypes";

const project = (
  id: number,
  name: string,
  stars: number,
  created_at: string | null,
): ProjectType => ({
  id,
  name,
  stars,
  created_at,
  type: "extension",
  description: "",
  img: { src: "", width: 1, height: 1 },
  website: null,
  forks: 0,
});

const defaultOrder = [
  project(2, "Free Game Claimer", 780, "2024-01-10"),
  project(1, "Search Automatic Rewards", 90, "2023-05-01"),
  project(4, "Gobar", 3, null),
];

const ids = (projects: ProjectType[]) => projects.map((p) => p.id);

describe("sortProjects", () => {
  it("puts the projects back in their default order with no sort", () => {
    const shuffled = [defaultOrder[2], defaultOrder[0], defaultOrder[1]];
    expect(ids(sortProjects(shuffled, NO_SORT, defaultOrder))).toEqual([
      2, 1, 4,
    ]);
  });

  it("sorts by stars, most first", () => {
    const fewestFirst = [...defaultOrder].reverse();
    expect(ids(sortProjects(fewestFirst, "stars-", defaultOrder))).toEqual([
      2, 1, 4,
    ]);
  });

  it("sorts by name and by date", () => {
    expect(ids(sortProjects(defaultOrder, "name+", defaultOrder))).toEqual([
      2, 4, 1,
    ]);
    expect(ids(sortProjects(defaultOrder, "date+", defaultOrder))).toEqual([
      4, 1, 2,
    ]);
  });

  it("keeps the default order for an unknown option", () => {
    expect(ids(sortProjects(defaultOrder, "bogus", defaultOrder))).toEqual([
      2, 1, 4,
    ]);
  });

  it("does not change its input", () => {
    const input = [...defaultOrder].reverse();
    const before = ids(input);
    sortProjects(input, "stars-", defaultOrder);
    expect(ids(input)).toEqual(before);
  });
});
