import type { FreeGame, PastGame } from "../../../scripts/free-games/model.mjs";
import { devicesOf } from "./controls";
import { splitIntoSections } from "./schedule";

const EPIC = "Epic Games";

export type EpicSections = {
  free: FreeGame[];
  /** Games Epic gives away in its phone app only. */
  phones: FreeGame[];
  upcoming: FreeGame[];
  past: PastGame[];
};

const isPhoneOnly = (game: FreeGame) =>
  devicesOf(game).every((device) => device === "mobile");

/** The part of the free games list that you claim on the Epic Games Store. */
export function epicSections(
  games: FreeGame[],
  past: PastGame[],
  now: number,
): EpicSections {
  const { free, upcoming } = splitIntoSections(
    games.filter(({ store }) => store === EPIC),
    now,
  );
  return {
    free: free.filter((game) => !isPhoneOnly(game)),
    phones: free.filter(isPhoneOnly),
    upcoming,
    past: past.filter(({ store }) => store === EPIC),
  };
}
