import { Language } from "../types/enums";
import {
  FREE_GAME_CLAIMER,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
} from "../components/extensions/extensionInfo";
import {
  localizedLanguages,
  normalizePath,
  splitLanguagePath,
} from "./localizedPaths";

/** Every language, in the order the language menu lists them. */
export const ALL_LANGUAGES: readonly Language[] = [
  Language.ENGLISH,
  Language.SLOVENIAN,
  Language.SPANISH,
  Language.FRENCH,
  Language.PORTUGUESE_BRAZIL,
  Language.VIETNAMESE,
  Language.CHINESE_SIMPLIFIED,
  Language.CHINESE_TRADITIONAL,
  Language.POLISH,
  Language.ITALIAN,
  Language.GERMAN,
  Language.JAPANESE,
  Language.THAI,
];

/** The languages of the pages the extensions open. */
export const EXTENSION_LANGUAGES: readonly Language[] = [
  Language.ENGLISH,
  Language.SLOVENIAN,
  Language.SPANISH,
  Language.FRENCH,
  Language.PORTUGUESE_BRAZIL,
  Language.VIETNAMESE,
  Language.CHINESE_SIMPLIFIED,
  Language.CHINESE_TRADITIONAL,
];

/** The languages the whole site is translated into. */
export const SITE_LANGUAGES: readonly Language[] = [
  Language.ENGLISH,
  Language.SLOVENIAN,
];

/** Each language's name in that language, as the menu shows it. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  [Language.ENGLISH]: "English",
  [Language.SLOVENIAN]: "Slovenščina",
  [Language.SPANISH]: "Español",
  [Language.FRENCH]: "Français",
  [Language.PORTUGUESE_BRAZIL]: "Português (Brasil)",
  [Language.VIETNAMESE]: "Tiếng Việt",
  [Language.CHINESE_SIMPLIFIED]: "简体中文",
  [Language.CHINESE_TRADITIONAL]: "繁體中文",
  [Language.POLISH]: "Polski",
  [Language.ITALIAN]: "Italiano",
  [Language.GERMAN]: "Deutsch",
  [Language.JAPANESE]: "日本語",
  [Language.THAI]: "ไทย",
};

/** True for the languages only some pages have. */
export function isPartialLanguage(language: Language): boolean {
  return !SITE_LANGUAGES.includes(language);
}

// The pages the extensions open: /donate, /uninstall, and an extension page's welcome view
const EXTENSION_VIEW_PATHS = ["/donate", "/uninstall"];
const WELCOME_VIEW_PATHS = [
  FREE_GAME_CLAIMER.page,
  SEARCH_AUTOMATIC_REWARDS.page,
  PROLIFIC_STUDIES_NOTIFIER.page,
];

/**
 * The languages a URL without a language can be shown in: the extensions' languages on the
 * views they open, else en and sl.
 */
export function viewLanguages(
  pathname: string,
  search: string,
): readonly Language[] {
  const path = normalizePath(pathname);
  if (EXTENSION_VIEW_PATHS.includes(path)) {
    return EXTENSION_LANGUAGES;
  }
  // Any non-empty value counts, as in ExtensionPage
  const isWelcome = Boolean(new URLSearchParams(search).get("welcome"));
  return isWelcome && WELCOME_VIEW_PATHS.includes(path)
    ? EXTENSION_LANGUAGES
    : SITE_LANGUAGES;
}

/** The language menu's entries: what this URL can show, plus the page's own URLs per language. */
export function menuLanguages(
  pathname: string,
  search: string,
): readonly Language[] {
  const { path } = splitLanguagePath(pathname);
  const offered = [...viewLanguages(path, search), ...localizedLanguages(path)];
  return ALL_LANGUAGES.filter((language) => offered.includes(language));
}

// A Map, not an object: a tag like "constructor" must not find Object.prototype's members
const BY_PRIMARY_SUBTAG = new Map<string, Language>([
  ["en", Language.ENGLISH],
  ["sl", Language.SLOVENIAN],
  ["es", Language.SPANISH],
  ["fr", Language.FRENCH],
  ["pt", Language.PORTUGUESE_BRAZIL],
  ["vi", Language.VIETNAMESE],
  ["pl", Language.POLISH],
  ["it", Language.ITALIAN],
  ["de", Language.GERMAN],
  ["ja", Language.JAPANESE],
  ["th", Language.THAI],
]);
const TRADITIONAL_REGIONS = ["tw", "hk", "mo"];

/**
 * Simplified or Traditional, read from any subtag: the script decides first
 * (zh-Hant-CN is Traditional, zh-cmn-Hans is Simplified), then the region, then
 * Cantonese (yue), which is written in Traditional. Romanised Chinese (Latn) has
 * no site language; anything else (zh, zh-cmn, zh-MY) is Simplified.
 */
function chineseVariant(subtags: string[]): Language | null {
  if (subtags.includes("hans")) {
    return Language.CHINESE_SIMPLIFIED;
  }
  if (subtags.includes("hant")) {
    return Language.CHINESE_TRADITIONAL;
  }
  if (subtags.includes("latn")) {
    return null;
  }
  const isTraditional =
    subtags.includes("yue") ||
    subtags.some((subtag) => TRADITIONAL_REGIONS.includes(subtag));
  return isTraditional
    ? Language.CHINESE_TRADITIONAL
    : Language.CHINESE_SIMPLIFIED;
}

/**
 * The site language a BCP 47 tag asks for, or null when the site has none for it.
 * Case-insensitive, and `_` counts as `-` (pt_BR).
 */
export function normalizeLanguage(
  tag: string | null | undefined,
): Language | null {
  const cleaned = (tag ?? "").trim().replace(/_/g, "-").toLowerCase();
  if (cleaned === "") {
    return null;
  }
  const [primary, ...subtags] = cleaned.split("-");
  if (primary === "zh") {
    return chineseVariant(subtags);
  }
  return BY_PRIMARY_SUBTAG.get(primary) ?? null;
}

export type LanguageInputs = {
  pathname: string;
  search: string;
  /** The visitor's own choice from the language menu, if they made one. */
  saved: Language | null;
  /** The `?lang=` hint of this visit. */
  urlHint: string | null;
  /** The browser's languages, most preferred first. */
  browser: readonly string[];
};

/**
 * The language to show: the URL's own (/pl/...), else the first candidate the view
 * offers, in the order saved choice, URL hint, browser languages; English when none fits.
 */
export function resolveLanguage({
  pathname,
  search,
  saved,
  urlHint,
  browser,
}: LanguageInputs): Language {
  const { urlLanguage } = splitLanguagePath(pathname);
  if (urlLanguage) {
    return urlLanguage;
  }
  const offered = viewLanguages(pathname, search);
  const match = [saved, urlHint, ...browser]
    .map(normalizeLanguage)
    .find(
      (language): language is Language =>
        language !== null && offered.includes(language),
    );
  return match ?? Language.ENGLISH;
}

/** The Intl locale for numbers shown in `language`. */
export function numberLocale(language: Language): string {
  switch (language) {
    case Language.ENGLISH:
      return "en-US";
    case Language.SLOVENIAN:
      return "sl-SI";
    default:
      return language;
  }
}
