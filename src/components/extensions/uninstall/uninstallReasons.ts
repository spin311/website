import {
  ExtensionInfo,
  FREE_GAME_CLAIMER,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
} from "../extensionInfo";

export type ReasonCode =
  | "not_needed"
  | "stopped_working"
  | "performance"
  | "missing_feature"
  | "unclear"
  | "other"
  | "msr_no_points"
  | "msr_account_worry"
  | "fgc_game_missed"
  | "prolific_reinstall";

/** The English `reason` saved for each code. The first six match the old form's labels. */
export const STORED_REASON: Record<ReasonCode, string> = {
  not_needed: "Don't need / use it anymore",
  stopped_working: "Stopped working",
  performance: "Performance issues",
  missing_feature: "Missing features I want / found something better",
  unclear: "Unclear how to use / bad design",
  other: "Other",
  msr_no_points: "Searches don't earn points",
  msr_account_worry: "Worried about my Microsoft account",
  fgc_game_missed: "A game wasn't claimed",
  prolific_reinstall: "Reinstalling to fix something",
};

// The names the extensions send; old Prolific Firefox builds add " Firefox".
const EXTENSIONS_BY_NAME: [string, ExtensionInfo][] = [
  ["Microsoft Automatic Rewards", SEARCH_AUTOMATIC_REWARDS],
  ["Prolific Studies Notifier", PROLIFIC_STUDIES_NOTIFIER],
  ["Free Game Claimer", FREE_GAME_CLAIMER],
];

const OWN_REASONS: Record<string, ReasonCode[]> = {
  [SEARCH_AUTOMATIC_REWARDS.page]: ["msr_no_points", "msr_account_worry"],
  [FREE_GAME_CLAIMER.page]: ["fgc_game_missed"],
  [PROLIFIC_STUDIES_NOTIFIER.page]: ["prolific_reinstall"],
};

export function findExtension(name: string | null): ExtensionInfo | null {
  if (!name) {
    return null;
  }
  const match = EXTENSIONS_BY_NAME.find(([prefix]) => name.startsWith(prefix));
  return match ? match[1] : null;
}

export function reasonsFor(info: ExtensionInfo | null): ReasonCode[] {
  const own = info ? (OWN_REASONS[info.page] ?? []) : [];
  return [
    "not_needed",
    "stopped_working",
    ...own,
    "performance",
    "missing_feature",
    "unclear",
    "other",
  ];
}

const VERSION = /^[0-9]{1,4}(\.[0-9]{1,4}){0,3}$/;
const LANG = /^[A-Za-z]{2,3}([-_][A-Za-z0-9]{1,8})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const BROWSERS = ["chrome", "firefox", "edge"];

function isRealDate(value: string): boolean {
  if (!DATE.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
  );
}

/** Same rules as the API; an invalid value becomes "". */
export function cleanParam(
  kind: "version" | "browser" | "lang" | "installed",
  raw: string | null,
): string {
  if (raw === null) {
    return "";
  }
  switch (kind) {
    case "version":
      return VERSION.test(raw) ? raw : "";
    case "browser":
      return BROWSERS.includes(raw) ? raw : "";
    case "lang":
      return LANG.test(raw) ? raw : "";
    case "installed":
      return isRealDate(raw) ? raw : "";
  }
}

/** Old Prolific Firefox builds send no browser param but end the name with "Firefox". */
export function browserOf(name: string | null, browserParam: string): string {
  if (browserParam === "" && name !== null && name.endsWith("Firefox")) {
    return "firefox";
  }
  return browserParam;
}

export function storeUrl(info: ExtensionInfo, browser: string): string {
  const base = browser === "firefox" ? info.firefoxUrl : info.chromeUrl;
  return `${base.split("?")[0]}?utm_source=uninstall-page&utm_medium=reinstall`;
}

// Issue forms (.github/ISSUE_TEMPLATE/*.yml) that have a field for version and
// environment details, by repo. The other two repos have no issue form (checked
// 4 Dec), so they keep a plain `?body=` prefill.
const ISSUE_FORMS: Record<string, { template: string; field: string }> = {
  [FREE_GAME_CLAIMER.githubUrl]: {
    template: "problem-report.yml",
    field: "diagnostics",
  },
};

export function issueUrl(
  info: ExtensionInfo,
  version: string,
  browser: string,
): string {
  const details = `Version: ${version || "unknown"}\nBrowser: ${browser || "unknown"}\n`;
  const form = ISSUE_FORMS[info.githubUrl];
  if (form) {
    return `${info.githubUrl}/issues/new?template=${form.template}&${form.field}=${encodeURIComponent(details)}`;
  }
  return `${info.githubUrl}/issues/new?body=${encodeURIComponent(`${details}\nWhat happened:\n`)}`;
}
