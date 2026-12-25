/** The site's languages. Every page is translated into all of them. */
export enum Language {
  ENGLISH = "en",
  SLOVENIAN = "sl",
  SPANISH = "es",
  FRENCH = "fr",
  PORTUGUESE_BRAZIL = "pt-BR",
  VIETNAMESE = "vi",
  CHINESE_SIMPLIFIED = "zh-CN",
  CHINESE_TRADITIONAL = "zh-TW",
  POLISH = "pl",
  ITALIAN = "it",
  GERMAN = "de",
  JAPANESE = "ja",
  THAI = "th",
}

export function isLanguage(value: string | null): value is Language {
  return Object.values(Language).includes(value as Language);
}
