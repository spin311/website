import React, { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faChevronDown } from "@fortawesome/free-solid-svg-icons";

import { useLanguage } from "../../context/LanguageContext";
import { ALL_LANGUAGES, LANGUAGE_NAMES } from "../../helpers/languages";
import { Language } from "../../types/enums";
import { movedIndex, typedIndex } from "./listKeys";

const LIST_ID = "language-list";
const NAMES = ALL_LANGUAGES.map((language) => LANGUAGE_NAMES[language]);
const optionId = (language: Language) => `language-${language}`;

function Flag({ language }: { language: Language }) {
  return (
    <img
      className="language-flag"
      src={`${import.meta.env.PUBLIC_URL ?? ""}/assets/flags/${language}.svg`}
      alt=""
      width={20}
      height={15}
    />
  );
}

/**
 * The language menu, with each language's flag and its own name. A select can't show
 * pictures, so this is a button with a listbox that takes the same keys.
 */
function LanguageSelect() {
  const { selectedLanguage, chooseLanguage, text } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    list.current?.focus({ preventScroll: true });
    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      list.current?.children[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [isOpen, activeIndex]);

  const open = () => {
    setActiveIndex(ALL_LANGUAGES.indexOf(selectedLanguage));
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
    button.current?.focus();
  };
  const choose = (language: Language) => {
    close();
    chooseLanguage(language);
  };

  const onButtonKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    }
  };
  const onListKeyDown = (event: React.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(ALL_LANGUAGES[activeIndex]);
      return;
    }
    if (event.key === "Escape") {
      close();
      return;
    }
    const next =
      movedIndex(event.key, activeIndex, NAMES.length) ??
      typedIndex(event.key, activeIndex, NAMES);
    if (next !== null) {
      event.preventDefault();
      setActiveIndex(next);
    }
  };

  return (
    <div ref={root} className="language-select">
      <button
        ref={button}
        type="button"
        className="language-button"
        aria-label={`${text.GENERAL.language}: ${LANGUAGE_NAMES[selectedLanguage]}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? LIST_ID : undefined}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={onButtonKeyDown}
      >
        <Flag language={selectedLanguage} />
        <span lang={selectedLanguage}>{LANGUAGE_NAMES[selectedLanguage]}</span>
        <FontAwesomeIcon icon={faChevronDown} />
      </button>
      {isOpen && (
        <ul
          ref={list}
          id={LIST_ID}
          className="language-list"
          role="listbox"
          tabIndex={-1}
          aria-label={text.GENERAL.language}
          aria-activedescendant={optionId(ALL_LANGUAGES[activeIndex])}
          onKeyDown={onListKeyDown}
        >
          {ALL_LANGUAGES.map((language, index) => (
            <li
              key={language}
              id={optionId(language)}
              className={index === activeIndex ? "language-active" : undefined}
              role="option"
              aria-selected={language === selectedLanguage}
              lang={language}
              onClick={() => choose(language)}
              onPointerMove={() => setActiveIndex(index)}
            >
              <Flag language={language} />
              <span>{LANGUAGE_NAMES[language]}</span>
              <FontAwesomeIcon icon={faCheck} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default LanguageSelect;
