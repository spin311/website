import type { ProjectType } from "../types/ComponentTypes";
import type { Language } from "../types/enums";
import { numberLocale } from "./languages";

/** What the website's API adds to a project after the page loads. */
export type ProjectStats = Partial<
  Pick<ProjectType, "stars" | "forks" | "created_at" | "users" | "rating">
>;

/** The project with its description's {users} and {rating} in the language's number format. */
export function withNumbers(
  project: ProjectType,
  language: Language,
): ProjectType {
  const { users = 0, rating = 0, description } = project;
  const locale = numberLocale(language);
  return {
    ...project,
    description: description
      .replace("{users}", users.toLocaleString(locale))
      .replace("{rating}", rating.toLocaleString(locale)),
  };
}
