import React from "react";

import { useLanguage } from "../../../context/LanguageContext";
import {
  ExtensionInfo,
  FREE_GAME_CLAIMER,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
} from "../extensionInfo";
import { ReasonCode, issueUrl, storeUrl } from "./uninstallReasons";
import LocalLink from "../../local-link/LocalLink";

type ReasonHelpProps = {
  code: ReasonCode;
  info: ExtensionInfo | null;
  version: string;
  browser: string;
};

// Translation group of each extension's FAQ.
const FAQ_GROUP: Record<string, string> = {
  [SEARCH_AUTOMATIC_REWARDS.page]: "MICROSOFT",
  [FREE_GAME_CLAIMER.page]: "CLAIMER",
  [PROLIFIC_STUDIES_NOTIFIER.page]: "PROLIFIC",
};

// Which FAQ question answers the reason, and the line that introduces it.
const FAQ_FOR_REASON: Partial<
  Record<ReasonCode, { intro: string; question: string; onlyFor?: string }>
> = {
  stopped_working: {
    intro: "help_faq",
    question: "q2",
    onlyFor: PROLIFIC_STUDIES_NOTIFIER.page,
  },
  fgc_game_missed: { intro: "help_game_missed", question: "q1" },
  msr_no_points: { intro: "help_no_points", question: "q1" },
};

const INTRO_KEY: Partial<Record<ReasonCode, string>> = {
  stopped_working: "help_stopped",
  performance: "help_performance",
  msr_account_worry: "help_account",
  unclear: "help_unclear",
  prolific_reinstall: "help_reinstalling",
  not_needed: "help_not_needed",
  missing_feature: "help_missing",
  other: "help_other",
};

const REINSTALL: ReasonCode[] = [
  "stopped_working",
  "fgc_game_missed",
  "performance",
  "unclear",
  "prolific_reinstall",
];
const REPORT: ReasonCode[] = [
  "stopped_working",
  "fgc_game_missed",
  "performance",
];
const FGC_PITCH_PAGES = [
  SEARCH_AUTOMATIC_REWARDS.page,
  PROLIFIC_STUDIES_NOTIFIER.page,
];

function ReasonHelp({ code, info, version, browser }: ReasonHelpProps) {
  const { text } = useLanguage();
  const u = text.UNINSTALL;
  const faq = FAQ_FOR_REASON[code];
  const showFaq =
    info !== null &&
    faq !== undefined &&
    (faq.onlyFor === undefined || faq.onlyFor === info.page);
  const showFgc =
    info !== null &&
    code === "not_needed" &&
    FGC_PITCH_PAGES.includes(info.page);
  // "unclear" points at the extension's page; without a page there is nothing to point at.
  const intro =
    code === "unclear" && info === null ? undefined : INTRO_KEY[code];
  // New tab, so Back never remounts the page (a second open would be counted and the form lost).
  const external = { target: "_blank", rel: "noopener noreferrer" };

  return (
    <div className="uninstall-help">
      {intro && <p>{u[intro]}</p>}
      {showFaq && info && (
        <p>
          {u[faq.intro]}{" "}
          <LocalLink to={`${info.page}#faq`} {...external}>
            {text[FAQ_GROUP[info.page]][faq.question]}
          </LocalLink>
        </p>
      )}
      {code === "unclear" && info && (
        <p>
          <LocalLink to={`${info.page}#setup`} {...external}>
            {u.setup_link}
          </LocalLink>
        </p>
      )}
      {showFgc && (
        <p>
          {u.help_fgc}{" "}
          <LocalLink to={FREE_GAME_CLAIMER.page} {...external}>
            {u.fgc_link}
          </LocalLink>
        </p>
      )}
      {info && (REINSTALL.includes(code) || REPORT.includes(code)) && (
        <p className="uninstall-actions">
          {REINSTALL.includes(code) && (
            <a href={storeUrl(info, browser)} {...external}>
              {u.reinstall}
            </a>
          )}
          {REPORT.includes(code) && (
            <a href={issueUrl(info, version, browser)} {...external}>
              {u.report}
            </a>
          )}
        </p>
      )}
    </div>
  );
}

export default ReasonHelp;
