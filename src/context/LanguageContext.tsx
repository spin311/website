import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import parse from "html-react-parser";

import enText from "../assets/translations/en.json";
import { ReactNodeProps } from "../types/PropTypes";
import { Language } from "../types/enums";
import type { Translations } from "../seo/routes";
import {
  ALL_LANGUAGES,
  SITE_LANGUAGES,
  resolveLanguage,
  viewLanguages,
} from "../helpers/languages";
import {
  readBrowserLanguages,
  readSavedLanguage,
  saveLanguageChoice,
} from "../helpers/preferences";
import { loadTranslations, loadedTranslations } from "../helpers/translations";

type LanguageContextType = {
  /** The language the page is shown in. */
  language: Language;
  /** The languages the current view can be shown in, in menu order. */
  languages: readonly Language[];
  /** A choice from the language menu: loads the language, then shows and saves it. */
  chooseLanguage: (newLanguage: Language) => void;
  /** The English/Slovenian flag button. */
  toggleLanguage: () => void;
  text: Translations;
  formatTextWithLineBreaks: (text: string) => ReactNode[];
  formatHtml: (html: string) => ReactNode | string;
};

const LanguageContext = createContext<LanguageContextType>({
  language: Language.ENGLISH,
  languages: SITE_LANGUAGES,
  chooseLanguage: () => {},
  toggleLanguage: () => {},
  text: {},
  formatTextWithLineBreaks: () => [],
  formatHtml: () => "",
});

/** The languages whose text is already in memory (src/index.tsx loads the first one). */
function readyTranslations(): Partial<Record<Language, Translations>> {
  return Object.fromEntries(
    ALL_LANGUAGES.flatMap((language): [Language, Translations][] => {
      const text = loadedTranslations(language);
      return text ? [[language, text]] : [];
    }),
  );
}

/**
 * `?lang=` is a hint for the whole visit: the extensions add it to the link they open,
 * and it still applies after the visitor follows a link without it. It is never saved.
 */
function useVisitHint(search: string): string | null {
  const urlLanguage = new URLSearchParams(search).get("lang");
  const [visitHint, setVisitHint] = useState(urlLanguage);
  if (urlLanguage !== null && urlLanguage !== visitHint) {
    setVisitHint(urlLanguage);
  }
  return urlLanguage ?? visitHint;
}

export function LanguageProvider({ children }: ReactNodeProps) {
  const { pathname, search } = useLocation();
  // Storage and the browser are read only in the browser; the server renders English
  const [saved, setSaved] = useState(() => readSavedLanguage());
  const [browser] = useState(readBrowserLanguages);
  const urlHint = useVisitHint(search);
  const [texts, setTexts] = useState(readyTranslations);
  const latestChoice = useRef<Language | null>(null);

  const wanted = resolveLanguage({ pathname, search, saved, urlHint, browser });
  const wantedText = texts[wanted];
  // Until a language's file has arrived, the page stays in English
  const language = wantedText ? wanted : Language.ENGLISH;
  const text = wantedText ?? enText;

  const addTranslations = useCallback(
    (newLanguage: Language, newText: Translations) => {
      setTexts((current) =>
        current[newLanguage] ? current : { ...current, [newLanguage]: newText },
      );
    },
    [],
  );

  // Reached by a link from a page that doesn't offer the language (the first page's
  // language is loaded before the first render)
  useEffect(() => {
    if (wantedText) {
      return;
    }
    loadTranslations(wanted).then(
      (loadedText) => addTranslations(wanted, loadedText),
      (error) => console.warn(`Could not load the ${wanted} text`, error),
    );
  }, [wanted, wantedText, addTranslations]);

  // Browsers pick Simplified or Traditional Chinese glyphs, and the CSS its fonts, by it
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const chooseLanguage = useCallback(
    (newLanguage: Language) => {
      latestChoice.current = newLanguage;
      loadTranslations(newLanguage).then(
        (loadedText) => {
          // A later choice that loaded first wins
          if (latestChoice.current !== newLanguage) {
            return;
          }
          addTranslations(newLanguage, loadedText);
          saveLanguageChoice(newLanguage);
          setSaved(newLanguage);
        },
        (error) =>
          console.warn(`Could not load the ${newLanguage} text`, error),
      );
    },
    [addTranslations],
  );

  const toggleLanguage = () => {
    chooseLanguage(
      language === Language.ENGLISH ? Language.SLOVENIAN : Language.ENGLISH,
    );
  };

  const formatTextWithLineBreaks = (text: string) => {
    return text.split("\n").map((line, index) => (
      <React.Fragment key={index}>
        {line}
        <br />
      </React.Fragment>
    ));
  };

  const formatHtml = (text: string) => {
    return parse(text || "");
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        languages: viewLanguages(pathname, search),
        chooseLanguage,
        toggleLanguage,
        text,
        formatTextWithLineBreaks,
        formatHtml,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
