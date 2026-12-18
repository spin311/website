import type { FreeGame } from "../../../scripts/free-games/model.mjs";

export type GameState = "now" | "next" | "ended";

// Twice-daily builds: a list older than this means the updates stopped.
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

export function isStale(updatedAt: string, now: number): boolean {
  return now - Date.parse(updatedAt) > STALE_AFTER_MS;
}

/** "18 Dec, 17:00" in `timeZone`; UTC adds its name, since the reader may be elsewhere. */
export function formatMoment(iso: string, timeZone?: string): string {
  const text = new Intl.DateTimeFormat("en-GB", {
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
function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function endLabel(game: FreeGame, timeZone?: string): string | null {
  if (!game.endsAt) {
    return null;
  }
  return game.isEndDateOnly
    ? `Free until ${formatDay(game.endsAt)}`
    : `Ends ${formatMoment(game.endsAt, timeZone)}`;
}

export function startLabel(game: FreeGame, timeZone?: string): string | null {
  return game.startsAt
    ? `Free from ${formatMoment(game.startsAt, timeZone)}`
    : null;
}

export function claimLabel(game: FreeGame, state: GameState): string {
  if (state === "next") {
    return `Open on ${game.store}`;
  }
  return game.isStoreLink ? `Claim on ${game.store}` : "Open giveaway";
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
