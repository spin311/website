import enText from "../assets/translations/en.json";
import slText from "../assets/translations/sl.json";
import type { Translations } from "../seo/routes";
import { Language } from "../types/enums";

const english: Translations = enText;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `record[key]` only when the record itself has it, never an inherited member. */
function ownValue(record: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(record, key)
    ? record[key]
    : undefined;
}

/**
 * English's groups and keys, each with the partial file's text where it has one.
 * Missing, blank and non-text values stay English, and keys English doesn't have are
 * dropped, so a page never shows an empty string or an unknown key.
 */
export function withEnglishFallback(
  englishText: Translations,
  partial: unknown,
): Translations {
  const source = isRecord(partial) ? partial : {};
  return Object.fromEntries(
    Object.entries(englishText).map(([group, keys]) => {
      const groupValue = ownValue(source, group);
      const translated = isRecord(groupValue) ? groupValue : {};
      return [
        group,
        Object.fromEntries(
          Object.entries(keys).map(([key, englishValue]) => {
            const value = ownValue(translated, key);
            const hasText = typeof value === "string" && value.trim() !== "";
            return [key, hasText ? value : englishValue];
          }),
        ),
      ];
    }),
  );
}

type PartialModule = { default: unknown };

// Separate chunks, fetched only by visitors who see that language
const PARTIAL_LOADERS: Partial<Record<Language, () => Promise<PartialModule>>> =
  {
    [Language.SPANISH]: () => import("../assets/translations/es.json"),
    [Language.FRENCH]: () => import("../assets/translations/fr.json"),
    [Language.PORTUGUESE_BRAZIL]: () =>
      import("../assets/translations/pt-BR.json"),
    [Language.VIETNAMESE]: () => import("../assets/translations/vi.json"),
    [Language.CHINESE_SIMPLIFIED]: () =>
      import("../assets/translations/zh-CN.json"),
    [Language.CHINESE_TRADITIONAL]: () =>
      import("../assets/translations/zh-TW.json"),
    [Language.POLISH]: () => import("../assets/translations/pl.json"),
    [Language.ITALIAN]: () => import("../assets/translations/it.json"),
    [Language.GERMAN]: () => import("../assets/translations/de.json"),
    [Language.JAPANESE]: () => import("../assets/translations/ja.json"),
    [Language.THAI]: () => import("../assets/translations/th.json"),
  };

// English and Slovenian are complete and in the main bundle; loaded languages are added
const loaded = new Map<Language, Translations>([
  [Language.ENGLISH, english],
  [Language.SLOVENIAN, slText],
]);

/** The language's text if it is ready to render now, else undefined. */
export function loadedTranslations(
  language: Language,
): Translations | undefined {
  return loaded.get(language);
}

/** The language's text, fetching its file first if it is a partial language. */
export async function loadTranslations(
  language: Language,
): Promise<Translations> {
  const cached = loaded.get(language);
  if (cached) {
    return cached;
  }
  const load = PARTIAL_LOADERS[language];
  if (!load) {
    throw new Error(`No translations for ${language}`);
  }
  const text = withEnglishFallback(english, (await load()).default);
  loaded.set(language, text);
  return text;
}
