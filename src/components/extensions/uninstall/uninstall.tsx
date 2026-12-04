import RouteMeta from "../../../seo/RouteMeta";
import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useLanguage } from "../../../context/LanguageContext";
import { readStorage } from "../../../helpers/preferences";
import { Language } from "../../../types/enums";
import ReasonHelp from "./ReasonHelp";
import { postOpen } from "./uninstallApi";
import {
  ReasonCode,
  browserOf,
  cleanParam,
  findExtension,
  reasonsFor,
} from "./uninstallReasons";
import { useUninstallAnswer } from "./useUninstallAnswer";

import "./uninstall.css";

const GENERIC_NAME = "Extension";
// The API cuts a message at 5000 characters and an email at 255.
const MAX_MESSAGE_LENGTH = 5000;
const MAX_CONTACT_LENGTH = 255;

/**
 * The prerendered page has no query, so everything read from the URL is set after
 * mount; the first client render must match the prerender (generic title and reasons).
 */
function useQueryFields() {
  const [searchParams] = useSearchParams();
  const [isReady, setIsReady] = useState(false);
  useEffect(() => setIsReady(true), []);
  const get = (key: string) => (isReady ? searchParams.get(key) : null);
  const rawName = get("extension");
  const version = cleanParam("version", get("v"));
  const browser = browserOf(rawName, cleanParam("browser", get("browser")));
  return {
    rawName,
    info: findExtension(rawName),
    version,
    browser,
    lang: cleanParam("lang", get("lang")),
    installed: cleanParam("installed", get("installed")),
  };
}

function Uninstall() {
  const { text, changeLanguage } = useLanguage();
  const fields = useQueryFields();
  const { info, version, browser, lang, installed, rawName } = fields;
  const answer = useUninstallAnswer({
    extension_name: rawName || GENERIC_NAME,
    version,
    browser,
    lang,
    installed,
  });
  const hasCountedOpen = useRef(false);
  const [searchParams] = useSearchParams();
  const [initialLang] = useState(() =>
    cleanParam("lang", searchParams.get("lang")).toLowerCase(),
  );

  // Read once, before the language provider stores its default: after that
  // there is no telling a saved choice from the default.
  useEffect(() => {
    if (readStorage("language") === null && initialLang.startsWith("sl")) {
      changeLanguage(Language.SLOVENIAN);
    }
  }, [initialLang, changeLanguage]);

  useEffect(() => {
    if (hasCountedOpen.current || !rawName || !version) {
      return;
    }
    hasCountedOpen.current = true;
    // A lost count must never disturb the page: the visitor still gets their answer form.
    postOpen({
      extension_name: rawName,
      version,
      browser,
      lang,
      installed,
    }).catch(() => undefined);
  }, [rawName, version, browser, lang, installed]);

  const u = text.UNINSTALL;
  const title = info
    ? u.title_named.replace("{name}", info.name)
    : u.title_generic;

  return (
    <>
      <RouteMeta path="/uninstall" />
      <div className="uninstall-form center" id="contact">
        <h1>{title}</h1>
        <p id="uninstall-lead">{u.lead}</p>
        <div
          role="group"
          aria-labelledby="uninstall-lead"
          className="uninstall-reasons"
        >
          {reasonsFor(info).map((code) => (
            <ReasonRow
              key={code}
              code={code}
              isSelected={answer.selected === code}
              isDisabled={answer.isBusy}
              hasError={answer.status === "error"}
              onSelect={() => void answer.selectReason(code)}
            >
              {answer.selected === code && (
                <ReasonHelp
                  code={code}
                  info={info}
                  version={version}
                  browser={browser}
                />
              )}
            </ReasonRow>
          ))}
        </div>
        <p className="uninstall-status" role="status" aria-live="polite">
          {answer.status === "error" ? u.error : ""}
          {answer.status === "saved" ? u.saved : ""}
        </p>
        {answer.selected && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void answer.send();
            }}
          >
            <label htmlFor="body">{u.message_label}</label>
            <textarea
              id="body"
              rows={4}
              maxLength={MAX_MESSAGE_LENGTH}
              value={answer.message}
              onChange={(event) => answer.setMessage(event.target.value)}
            />
            <label htmlFor="contactInput">{u.contact_label}</label>
            <input
              type="text"
              id="contactInput"
              maxLength={MAX_CONTACT_LENGTH}
              autoComplete="email"
              value={answer.contact}
              onChange={(event) => answer.setContact(event.target.value)}
            />
            <small className="uninstall-note">{u.contact_note}</small>
            <button type="submit" disabled={!answer.canSend}>
              {answer.isBusy ? text.CONTACT.sending : text.CONTACT.send}
            </button>
            <p className="uninstall-status" role="status" aria-live="polite">
              {answer.status === "sent" ? u.sent : ""}
            </p>
          </form>
        )}
      </div>
    </>
  );
}

type ReasonRowProps = {
  code: ReasonCode;
  isSelected: boolean;
  isDisabled: boolean;
  hasError: boolean;
  onSelect: () => void;
  children: React.ReactNode;
};

function ReasonRow({
  code,
  isSelected,
  isDisabled,
  hasError,
  onSelect,
  children,
}: ReasonRowProps) {
  const { text } = useLanguage();
  return (
    <div className="uninstall-reason-row">
      <button
        type="button"
        className="uninstall-reason-btn"
        aria-pressed={isSelected}
        aria-disabled={isDisabled ? "true" : undefined}
        onClick={onSelect}
      >
        <span>{text.UNINSTALL[`r_${code}`]}</span>
        <span className="uninstall-saved" aria-hidden="true">
          {isSelected && !hasError ? text.UNINSTALL.saved : ""}
        </span>
      </button>
      {children}
    </div>
  );
}

export default Uninstall;
