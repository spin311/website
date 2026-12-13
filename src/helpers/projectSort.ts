import { ProjectType } from "../types/ComponentTypes";

export const NO_SORT = "";

type Compare = (a: ProjectType, b: ProjectType) => number;

const createdTime = (project: ProjectType) =>
  new Date(project.created_at ?? 0).getTime();

const COMPARE_BY_OPTION: Record<string, Compare> = {
  "stars-": (a, b) => b.stars - a.stars,
  "stars+": (a, b) => a.stars - b.stars,
  "name+": (a, b) => a.name.localeCompare(b.name),
  "name-": (a, b) => b.name.localeCompare(a.name),
  "date+": (a, b) => createdTime(a) - createdTime(b),
  "date-": (a, b) => createdTime(b) - createdTime(a),
};

function byDefaultOrder(defaultOrder: ProjectType[]): Compare {
  const position = new Map(defaultOrder.map((p, index) => [p.id, index]));
  const positionOf = (project: ProjectType) =>
    position.get(project.id) ?? defaultOrder.length;
  return (a, b) => positionOf(a) - positionOf(b);
}

export function sortProjects(
  projects: ProjectType[],
  option: string,
  defaultOrder: ProjectType[],
): ProjectType[] {
  const compare = COMPARE_BY_OPTION[option] ?? byDefaultOrder(defaultOrder);
  return [...projects].sort(compare);
}
