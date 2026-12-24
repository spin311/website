import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import parse from "html-react-parser";

import enText from "../assets/translations/en.json";
import { ReactNodeProps } from "../types/PropTypes";
import { Language } from "../types/enums";
import type { Translations } from "../seo/routes";
import {
  ALL_LANGUAGES,
  SITE_LANGUAGES,
  menuLanguages,
  resolveLanguage,
} from "../helpers/languages";
import { localizedPath, splitLanguagePath } from "../helpers/localizedPaths";
import {
  readBrowserLanguages,
  readSavedLanguage,
  saveLanguageChoice,
} from "../helpers/preferences";
import { loadTranslations, loadedTranslations } from "../helpers/translations";

type LanguageContextType = {
  /** The language the page is shown in. */
  language: Language;
  /** The language in the page's URL (/pl/...), null without one. */
  urlLanguage: Language | null;
  /** The menu's value: the language asked for, which can still be loading. */
  selectedLanguage: Language;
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
  urlLanguage: null,
  selectedLanguage: Language.ENGLISH,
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
 * A URL's language (/pl/...) or `?lang=` is a hint for the whole visit: the extensions add
 * `?lang=` to the link they open, and it still applies after the visitor follows a link
 * without it. It is never saved.
 */
function useVisitHint(
  search: string,
  urlLanguage: Language | null,
): string | null {
  // An empty `?lang=` is no hint, so it can't wipe the visit's earlier one
  const hint = urlLanguage ?? (new URLSearchParams(search).get("lang") || null);
  const [visitHint, setVisitHint] = useState(hint);
  if (hint !== null && hint !== visitHint) {
    setVisitHint(hint);
  }
  return hint ?? visitHint;
}

export function LanguageProvider({ children }: ReactNodeProps) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const { urlLanguage, path } = splitLanguagePath(pathname);
  // Storage and the browser are read only in the browser; the server renders English
  const [saved, setSaved] = useState(() => readSavedLanguage());
  const [browser] = useState(readBrowserLanguages);
  const urlHint = useVisitHint(search, urlLanguage);
  const [texts, setTexts] = useState(readyTranslations);
  // The language whose file failed to load, so it isn't requested again in a loop
  const [failed, setFailed] = useState<Language | null>(null);

  const wanted = resolveLanguage({ pathname, search, saved, urlHint, browser });
  const wantedText = texts[wanted];
  // Until a language's file has arrived, the page stays in English
  const language = wantedText ? wanted : Language.ENGLISH;
  const text = wantedText ?? enText;
  // The menu shows the language asked for while its file loads, and what is on
  // screen once a load has failed
  const selectedLanguage = failed === wanted ? language : wanted;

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
  // Also the retry after a failed load: choosing a language again clears `failed`.
  useEffect(() => {
    if (wantedText || failed === wanted) {
      return;
    }
    loadTranslations(wanted).then(
      (loadedText) => addTranslations(wanted, loadedText),
      (error) => {
        console.warn(`Could not load the ${wanted} text`, error);
        setFailed(wanted);
      },
    );
  }, [wanted, wantedText, failed, addTranslations]);

  // Browsers pick Simplified or Traditional Chinese glyphs, and the CSS its fonts, by it
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Applies at once: the page switches when the language's file is in (the effect
  // above loads it), and the latest choice always wins because only `wanted` renders.
  const chooseLanguage = useCallback(
    (newLanguage: Language) => {
      saveLanguageChoice(newLanguage);
      setSaved(newLanguage);
      setFailed(null);
      // A page with a URL per language moves to the chosen one's
      const newPath = localizedPath(path, newLanguage);
      if (newPath !== pathname) {
        // The page may have changed the query without the router (free games filters)
        void navigate(`${newPath}${window.location.search}${hash}`, {
          replace: true,
        });
      }
    },
    [navigate, path, pathname, hash],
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
        urlLanguage,
        selectedLanguage,
        languages: menuLanguages(pathname, search),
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
