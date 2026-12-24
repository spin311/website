import { isLanguage, Language } from "../types/enums";
import {
  isPartialLanguage,
  menuLanguages,
  normalizeLanguage,
  resolveLanguage,
} from "./languages";
import { localizedPath, splitLanguagePath } from "./localizedPaths";

const LANGUAGE_CHOICE_KEY = "languageChoice";
// Before languageChoice the provider wrote "en" here on every first visit, so only a
// stored "sl" (from the toggle or ?lang=sl) was the visitor's own choice.
const LEGACY_LANGUAGE_KEY = "language";
const DARK_MODE_KEY = "darkMode";
const WEBSITE_FORM_KEY = "websiteFormInputs";
const WEBSITE_FORM_PATH = "/microsoft-automatic-rewards/mobile/website";

/** localStorage read that is safe on the server and in browsers that block storage. */
export function readStorage(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The language the visitor picked in the language menu, or null if they never did. */
export function readSavedLanguage(
  read: (key: string) => string | null = readStorage,
): Language | null {
  const choice = read(LANGUAGE_CHOICE_KEY);
  if (isLanguage(choice)) {
    return choice;
  }
  return read(LEGACY_LANGUAGE_KEY) === Language.SLOVENIAN
    ? Language.SLOVENIAN
    : null;
}

type ChoiceStorage = Pick<Storage, "setItem" | "removeItem">;

/** Saves a choice made in the language menu. Nothing else may write it. */
export function saveLanguageChoice(
  language: Language,
  storage?: ChoiceStorage,
): void {
  try {
    const target = storage ?? window.localStorage;
    target.setItem(LANGUAGE_CHOICE_KEY, language);
    target.removeItem(LEGACY_LANGUAGE_KEY);
  } catch (error) {
    // Blocked storage: the choice still applies until the visitor leaves the site
    console.warn("Could not save the language choice", error);
  }
}

/**
 * The browser's languages, most preferred first. Empty on the server: reading `window`
 * rather than the global `navigator`, which Node 21+ also has, keeps the prerender English.
 */
export function readBrowserLanguages(): readonly string[] {
  if (typeof window === "undefined") {
    return [];
  }
  const { languages, language } = window.navigator;
  if (languages && languages.length > 0) {
    return languages;
  }
  return language ? [language] : [];
}

/**
 * Where a link with `?lang=` should open: the page's own URL in that language, or null to
 * stay. The extensions link to the English URL and add `?lang=`, so they don't need to know
 * which pages have which languages. A choice saved from the language menu goes first.
 */
export function localizedLanding(
  pathname: string,
  search: string,
  hash: string,
): string | null {
  const params = new URLSearchParams(search);
  const hint = normalizeLanguage(params.get("lang"));
  if (!hint || splitLanguagePath(pathname).urlLanguage) {
    return null;
  }
  const offered = menuLanguages(pathname, search);
  const language = [readSavedLanguage(), hint].find(
    (candidate) => candidate !== null && offered.includes(candidate),
  );
  // Only the fully translated languages have the What's new section
  if (!language || (hash === "#whats-new" && isPartialLanguage(language))) {
    return null;
  }
  const localized = localizedPath(pathname, language);
  if (localized === pathname) {
    return null;
  }
  params.delete("lang");
  const query = params.toString();
  return `${localized}${query ? `?${query}` : ""}${hash}`;
}

/** The language a page load starts in, from what is saved, the URL and the browser. */
export function visitLanguage(pathname: string, search: string): Language {
  return resolveLanguage({
    pathname,
    search,
    saved: readSavedLanguage(),
    urlHint: new URLSearchParams(search).get("lang"),
    browser: readBrowserLanguages(),
  });
}

export function readStoredDarkMode(): boolean {
  const stored = readStorage(DARK_MODE_KEY);
  if (!stored) {
    return false;
  }
  try {
    return JSON.parse(stored) === true;
  } catch {
    return false;
  }
}

/**
 * The prerendered HTML is the default visit: the URL's language (English without one),
 * light theme, nothing saved.
 * Hydrating it for any other visitor would mismatch, so those visitors get a client
 * render instead.
 */
export function canHydratePrerenderedHtml(
  pathname: string,
  search: string,
): boolean {
  const params = new URLSearchParams(search);
  // /donate?thanks=… shows a card the prerendered page doesn't have
  if (params.get("thanks")) {
    return false;
  }
  // The welcome view replaces the page the HTML was prerendered for
  if (params.get("welcome")) {
    return false;
  }
  if (
    visitLanguage(pathname, search) !==
      (splitLanguagePath(pathname).urlLanguage ?? Language.ENGLISH) ||
    readStoredDarkMode()
  ) {
    return false;
  }
  // The mobile-searches form restores its last inputs from localStorage
  return !(
    pathname.startsWith(WEBSITE_FORM_PATH) &&
    readStorage(WEBSITE_FORM_KEY) !== null
  );
}
