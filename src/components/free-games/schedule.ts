import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { numberLocale } from "../../helpers/languages";
import { Language } from "../../types/enums";

/** The FREE_GAMES translations and the language they are in. */
export type Labels = { text: Record<string, string>; language: Language };

/** Day before month in English too: the page's readers are mostly outside the US. */
const dateLocale = (language: Language) =>
  language === Language.ENGLISH ? "en-GB" : numberLocale(language);

export type GameState = "now" | "next" | "ended";

// Builds run at least twice a day: a list older than this means the updates stopped.
const STALE_AFTER_MS = 36 * 60 * 60 * 1000;
const STORE_ORDER = [
  "Epic Games",
  "Steam",
  "GOG",
  "Prime Gaming",
  "IndieGala",
  "itch.io",
];

export function gameState(
  game: Pick<FreeGame, "startsAt" | "endsAt">,
  now: number,
): GameState {
  if (game.endsAt && Date.parse(game.endsAt) <= now) {
    return "ended";
  }
  if (game.startsAt && Date.parse(game.startsAt) > now) {
    return "next";
  }
  return "now";
}

/** The link goes to a site that hands out keys, not to the store where the game is free. */
export function isGiveaway(game: Pick<FreeGame, "isStoreLink">): boolean {
  return !game.isStoreLink;
}

// These stores' own free offers always end, even when the feed doesn't say when.
const LIMITED_STORES = ["Epic Games", "Steam", "GOG"];

const isOpenEnded = (game: FreeGame) =>
  !game.endsAt && !LIMITED_STORES.includes(game.store);

export type PageSections = {
  free: FreeGame[];
  openEnded: FreeGame[];
  upcoming: FreeGame[];
  giveaways: FreeGame[];
};

export function splitIntoSections(
  games: FreeGame[],
  now: number,
): PageSections {
  const current = games.filter((game) => gameState(game, now) === "now");
  const onStore = current.filter((game) => !isGiveaway(game));
  return {
    free: onStore.filter((game) => !isOpenEnded(game)),
    openEnded: onStore.filter(isOpenEnded),
    upcoming: games.filter((game) => gameState(game, now) === "next"),
    giveaways: current.filter(isGiveaway),
  };
}

/** "na.alienwarearena.com" becomes "alienwarearena.com", the name readers know. */
export function giveawaySite(game: Pick<FreeGame, "url">): string {
  return new URL(game.url).hostname.split(".").slice(-2).join(".");
}

export function isStale(updatedAt: string, now: number): boolean {
  return now - Date.parse(updatedAt) > STALE_AFTER_MS;
}

/** "18 Dec, 17:00" in `timeZone`; UTC adds its name, since the reader may be elsewhere. */
export function formatMoment(
  iso: string,
  language: Language,
  timeZone?: string,
): string {
  const text = new Intl.DateTimeFormat(dateLocale(language), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(new Date(iso));
  return timeZone === "UTC" ? `${text} UTC` : text;
}

/** A calendar day from a source without times, the same in every time zone. */
export function formatDay(iso: string, language: Language): string {
  return new Intl.DateTimeFormat(dateLocale(language), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function endLabel(
  game: FreeGame,
  { text, language }: Labels,
  timeZone?: string,
): string | null {
  if (!game.endsAt) {
    return null;
  }
  if (!game.isEndDateOnly) {
    return text.ends.replace(
      "{date}",
      formatMoment(game.endsAt, language, timeZone),
    );
  }
  const label = isGiveaway(game) ? text.until : text.free_until;
  return label.replace("{date}", formatDay(game.endsAt, language));
}

const HOUR_MS = 60 * 60 * 1000;

/** "Ends in 5 hours" on a game's last day; null before that or without an exact time. */
export function lastDayLabel(
  game: FreeGame,
  { text, language }: Labels,
  now: number,
): string | null {
  const left = game.endsAt ? Date.parse(game.endsAt) - now : 0;
  if (game.isEndDateOnly || left <= 0 || left >= 24 * HOUR_MS) {
    return null;
  }
  const format = new Intl.RelativeTimeFormat(dateLocale(language));
  const time =
    left >= HOUR_MS
      ? format.format(Math.floor(left / HOUR_MS), "hour")
      : format.format(Math.max(1, Math.floor(left / 60_000)), "minute");
  return text.ends_in.replace("{time}", time);
}

export function startLabel(
  game: FreeGame,
  { text, language }: Labels,
  timeZone?: string,
): string | null {
  return game.startsAt
    ? text.free_from.replace(
        "{date}",
        formatMoment(game.startsAt, language, timeZone),
      )
    : null;
}

export function claimLabel(
  game: FreeGame,
  state: GameState,
  { text }: Labels,
): string {
  if (state === "next") {
    return text.open_on.replace("{store}", game.store);
  }
  return game.isStoreLink
    ? text.claim_on.replace("{store}", game.store)
    : text.open_giveaway;
}

export type StoreFilter = { store: string; count: number };

export function storeFilters(games: FreeGame[]): StoreFilter[] {
  const counts = new Map<string, number>();
  games.forEach((game) =>
    counts.set(game.store, (counts.get(game.store) ?? 0) + 1),
  );
  const rank = (store: string) => {
    const index = STORE_ORDER.indexOf(store);
    return index === -1 ? STORE_ORDER.length : index;
  };
  return [...counts.entries()]
    .map(([store, count]) => ({ store, count }))
    .sort(
      (a, b) => rank(a.store) - rank(b.store) || a.store.localeCompare(b.store),
    );
}
