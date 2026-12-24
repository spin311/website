import type { FreeGame } from "../../../scripts/free-games/model.mjs";

export const SORTS = ["ending", "newest", "price"] as const;
export type Sort = (typeof SORTS)[number];

export const DEVICES = ["pc", "mobile", "vr", "console"] as const;
export type Device = (typeof DEVICES)[number];

export type Controls = {
  store: string | null;
  device: Device | null;
  sort: Sort;
};

export const DEFAULT_CONTROLS: Controls = {
  store: null,
  device: null,
  sort: "ending",
};

/** `platforms` names only devices other than a PC. */
export function deviceOf({ platforms }: Pick<FreeGame, "platforms">): Device {
  if (!platforms) {
    return "pc";
  }
  if (/android|ios/i.test(platforms)) {
    return "mobile";
  }
  if (/\bvr\b|quest|rift/i.test(platforms)) {
    return "vr";
  }
  if (/playstation|xbox|switch/i.test(platforms)) {
    return "console";
  }
  return "pc";
}

export function devicesIn(games: FreeGame[]): Device[] {
  const present = new Set(games.map(deviceOf));
  return DEVICES.filter((device) => present.has(device));
}

const addedTime = (game: FreeGame) =>
  Date.parse(game.addedAt ?? game.startsAt ?? "") || 0;
const price = (game: FreeGame) => Number(game.worth?.slice(1) ?? 0);

const COMPARE: Record<Sort, (a: FreeGame, b: FreeGame) => number> = {
  // The data already lists the games ending soonest first
  ending: () => 0,
  newest: (a, b) => addedTime(b) - addedTime(a),
  price: (a, b) => price(b) - price(a),
};

export function applyControls(
  games: FreeGame[],
  { store, device, sort }: Controls,
): FreeGame[] {
  return games
    .filter((game) => !store || game.store === store)
    .filter((game) => !device || deviceOf(game) === device)
    .sort(COMPARE[sort]);
}

export function controlsFromSearch(search: string): Controls {
  const params = new URLSearchParams(search);
  return {
    store: params.get("store") || null,
    device: DEVICES.find((device) => device === params.get("device")) ?? null,
    sort:
      SORTS.find((sort) => sort === params.get("sort")) ??
      DEFAULT_CONTROLS.sort,
  };
}

export function searchWithControls(search: string, controls: Controls): string {
  const params = new URLSearchParams(search);
  const values = {
    store: controls.store,
    device: controls.device,
    sort: controls.sort === DEFAULT_CONTROLS.sort ? null : controls.sort,
  };
  Object.entries(values).forEach(([name, value]) => {
    if (value) {
      params.set(name, value);
    } else {
      params.delete(name);
    }
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}
