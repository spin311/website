import { type FreeGame, titleKey } from "../../../scripts/free-games/model.mjs";
import { type Tag, TAGS } from "../../../scripts/free-games/tags.mjs";
import { storeFilters } from "./schedule";

export const SORTS = ["price", "rating", "ending", "newest"] as const;
export type Sort = (typeof SORTS)[number];

export const DEVICES = ["pc", "mobile", "vr", "console"] as const;
export type Device = (typeof DEVICES)[number];

export const EXCLUSIONS = ["ai", "mature"] as const;
export type Exclusion = (typeof EXCLUSIONS)[number];

export type Controls = {
  query: string;
  /** Empty means all. A game needs one of the chosen stores, one of the tags and one of the devices. */
  stores: string[];
  devices: Device[];
  tags: Tag[];
  hidden: Exclusion[];
  sort: Sort;
};

export const DEFAULT_CONTROLS: Controls = {
  query: "",
  stores: [],
  devices: [],
  tags: [],
  hidden: [],
  sort: "price",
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

export type TagCount = { tag: Tag; count: number };

/** The tags the games have, most common first. */
export function tagsIn(games: FreeGame[]): TagCount[] {
  return TAGS.map(({ key }) => ({
    tag: key,
    count: games.filter((game) => game.details?.tags.includes(key)).length,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
}

export function matchesQuery(title: string, query: string): boolean {
  return titleKey(title).includes(titleKey(query));
}

/** Only what a store said counts: a game nobody labelled stays in the list. */
const IS_EXCLUDED: Record<Exclusion, (game: FreeGame) => boolean> = {
  ai: (game) => game.details?.usesAi === true,
  mature: (game) => game.details?.isMature === true,
};

const addedTime = (game: FreeGame) =>
  Date.parse(game.addedAt ?? game.startsAt ?? "") || 0;
const price = (game: FreeGame) => Number(game.worth?.slice(1) ?? 0);
const rating = (game: FreeGame) => game.details?.positivePercent ?? -1;

const COMPARE: Record<Sort, (a: FreeGame, b: FreeGame) => number> = {
  // The data already lists the games ending soonest first, which also orders equal ones below
  ending: () => 0,
  newest: (a, b) => addedTime(b) - addedTime(a),
  price: (a, b) => price(b) - price(a),
  rating: (a, b) => rating(b) - rating(a),
};

const hasChosen = <T>(chosen: T[], own: T[]) =>
  chosen.length === 0 || own.some((value) => chosen.includes(value));

export function applyControls(
  games: FreeGame[],
  { query, stores, devices, tags, hidden, sort }: Controls,
): FreeGame[] {
  return games
    .filter((game) =>
      matchesQuery(`${game.title} ${game.baseGame ?? ""}`, query),
    )
    .filter((game) => !hidden.some((exclusion) => IS_EXCLUDED[exclusion](game)))
    .filter((game) => hasChosen(tags, game.details?.tags ?? []))
    .filter((game) => hasChosen(stores, [game.store]))
    .filter((game) => hasChosen(devices, devicesOf(game)))
    .sort(COMPARE[sort]);
}

/** Drops choices no game has today: an old link can name a store, device or tag that is gone. */
export function availableControls(
  chosen: Controls,
  games: FreeGame[],
): Controls {
  return {
    ...chosen,
    stores: storeFilters(games)
      .map(({ store }) => store)
      .filter((store) => chosen.stores.includes(store)),
    devices: devicesIn(games).filter((device) =>
      chosen.devices.includes(device),
    ),
    tags: tagsIn(games)
      .map(({ tag }) => tag)
      .filter((tag) => chosen.tags.includes(tag)),
  };
}

/** `prefix` keeps the DLC list's choices apart from the games' in the address. */
export function controlsFromSearch(search: string, prefix = ""): Controls {
  const params = new URLSearchParams(search);
  const get = (name: string) => params.get(prefix + name);
  const listOf = (name: string) => get(name)?.split(",").filter(Boolean) ?? [];
  const [tags, hidden, devices] = ["tag", "hide", "device"].map(listOf);
  return {
    query: get("q") ?? "",
    tags: TAGS.map(({ key }) => key).filter((key) => tags.includes(key)),
    hidden: EXCLUSIONS.filter((exclusion) => hidden.includes(exclusion)),
    stores: [...new Set(listOf("store"))],
    devices: DEVICES.filter((device) => devices.includes(device)),
    sort: SORTS.find((sort) => sort === get("sort")) ?? DEFAULT_CONTROLS.sort,
  };
}

export function searchWithControls(
  search: string,
  controls: Controls,
  prefix = "",
): string {
  const params = new URLSearchParams(search);
  const values = {
    q: controls.query.trim(),
    tag: controls.tags.join(","),
    hide: controls.hidden.join(","),
    store: controls.stores.join(","),
    device: controls.devices.join(","),
    sort: controls.sort === DEFAULT_CONTROLS.sort ? null : controls.sort,
  };
  Object.entries(values).forEach(([name, value]) => {
    if (value) {
      params.set(prefix + name, value);
    } else {
      params.delete(prefix + name);
    }
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}
