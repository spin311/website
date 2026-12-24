import localizedPages from "../seo/localizedPages.json";
import { Language } from "../types/enums";

/**
 * Pages that also exist at a URL of their own per language, e.g. /pl/free-games. The list
 * (src/seo/localizedPages.json) is shared with the sitemap script. English has no prefix.
 */
const LOCALIZED_PAGES = new Map(
  Object.entries(localizedPages) as [string, Language[]][],
);

/** The router matches paths ignoring case and a trailing slash, so this does too. */
export function normalizePath(pathname: string): string {
  return pathname.toLowerCase().replace(/(.)\/$/, "$1");
}

export function localizedLanguages(path: string): readonly Language[] {
  return LOCALIZED_PAGES.get(normalizePath(path)) ?? [];
}

type PagePath = {
  /** The language the URL is for, or null for a URL without a language. */
  urlLanguage: Language | null;
  /** The path without its language, which is what the routes match. */
  path: string;
};

export function splitLanguagePath(pathname: string): PagePath {
  const [, prefix, rest] =
    /^\/([^/]+)(.*)$/.exec(normalizePath(pathname)) ?? [];
  const path = rest || "/";
  const urlLanguage = localizedLanguages(path).find(
    (language) => language.toLowerCase() === prefix,
  );
  return urlLanguage
    ? { urlLanguage, path }
    : { urlLanguage: null, path: pathname };
}

/** `href` (a path, with any query and hash) in `language`, or unchanged if it has no such page. */
export function localizedPath(href: string, language: Language): string {
  const [, pathname, suffix] = /^([^?#]*)(.*)$/.exec(href)!;
  if (!localizedLanguages(pathname).includes(language)) {
    return href;
  }
  const page = pathname === "/" ? "" : pathname;
  return `/${language.toLowerCase()}${page}${suffix}`;
}

/** Every localized page's path and language, for the prerender. */
export const LOCALIZED_PATHS = [...LOCALIZED_PAGES].flatMap(
  ([path, languages]) =>
    languages.map((language) => ({
      path: localizedPath(path, language),
      language,
    })),
);
