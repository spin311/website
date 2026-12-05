import React from "react";

import { useLanguage } from "../../context/LanguageContext";
import { LANGUAGE_NAMES } from "../../helpers/languages";
import { isLanguage } from "../../types/enums";

/** The language menu of the pages the extensions open; each language in its own name. */
function LanguageSelect() {
  const { selectedLanguage, languages, chooseLanguage, text } = useLanguage();

  return (
    <select
      id="language-select"
      className="language-select"
      value={selectedLanguage}
      aria-label={text.GENERAL.language}
      onChange={(event) => {
        const choice = event.target.value;
        if (isLanguage(choice)) {
          chooseLanguage(choice);
        }
      }}
    >
      {languages.map((option) => (
        <option key={option} value={option} lang={option}>
          {LANGUAGE_NAMES[option]}
        </option>
      ))}
    </select>
  );
}

export default LanguageSelect;
