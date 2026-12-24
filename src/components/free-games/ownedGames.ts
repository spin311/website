import { useEffect, useState } from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { titleKey } from "../../../scripts/free-games/model.mjs";
import { readStorage } from "../../helpers/preferences";

const STORAGE_KEY = "ownedFreeGames";
const MAX_OWNED = 300;

/** Not the id: a game's id changes when Epic's feed takes over from GamerPower. */
export function gameKey(game: Pick<FreeGame, "store" | "title">): string {
  return `${game.store}:${titleKey(game.title)}`;
}

export function parseOwned(stored: string | null): string[] {
  try {
    const value: unknown = JSON.parse(stored ?? "[]");
    return Array.isArray(value)
      ? value.filter((key): key is string => typeof key === "string")
      : [];
  } catch {
    return [];
  }
}

export function toggleOwned(owned: string[], key: string): string[] {
  return owned.includes(key)
    ? owned.filter((other) => other !== key)
    : [...owned, key].slice(-MAX_OWNED);
}

/** The games the visitor marked as theirs, saved in this browser only. */
export function useOwnedGames() {
  const [owned, setOwned] = useState<string[]>([]);

  // After the first render, which has to match the prerendered page
  useEffect(() => {
    setOwned(parseOwned(readStorage(STORAGE_KEY)));
  }, []);

  const toggle = (game: FreeGame) => {
    const next = toggleOwned(owned, gameKey(game));
    setOwned(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn("Could not save the games you have", error);
    }
  };

  return {
    isOwned: (game: FreeGame) => owned.includes(gameKey(game)),
    toggle,
  };
}
