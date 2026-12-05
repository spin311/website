/**
 * English and Slovenian translate the whole site. The others translate only the pages
 * the browser extensions open (src/helpers/languages.ts), and fall back to English
 * key by key (src/helpers/translations.ts).
 */
export enum Language {
  ENGLISH = "en",
  SLOVENIAN = "sl",
  SPANISH = "es",
  FRENCH = "fr",
  PORTUGUESE_BRAZIL = "pt-BR",
  VIETNAMESE = "vi",
  CHINESE_SIMPLIFIED = "zh-CN",
  CHINESE_TRADITIONAL = "zh-TW",
}

export function isLanguage(value: string | null): value is Language {
  return Object.values(Language).includes(value as Language);
}
