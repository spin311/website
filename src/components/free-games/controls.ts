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

const DEVICE_NAMES: Record<Device, RegExp> = {
  pc: /\bpc\b/i,
  mobile: /android|ios/i,
  vr: /\bvr\b|quest|rift/i,
  console: /playstation|xbox|switch/i,
};

/** A game without `platforms` runs on a PC. */
export function devicesOf({
  platforms,
}: Pick<FreeGame, "platforms">): Device[] {
  const named = DEVICES.filter((device) =>
    DEVICE_NAMES[device].test(platforms ?? ""),
  );
  return named.length > 0 ? named : ["pc"];
}

export function devicesIn(games: FreeGame[]): Device[] {
  const present = new Set(games.flatMap(devicesOf));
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
    .filter((game) => !device || devicesOf(game).includes(device))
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
