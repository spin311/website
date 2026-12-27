// Free DLC and in-game items. The list is for paid DLC that is free for now; DLC that never cost
// anything, bonus codes and keys are kept apart from it.
import { fillFromPublished, publishedDetails, steamAppIdIn } from "./details.mjs";
import { priceOrNull, titleKey } from "./model.mjs";
import { MOST_TAGS } from "./tags.mjs";

/** @typedef {import("./model.mjs").FreeGameCandidate} Candidate */
/** @typedef {import("./details.mjs").SteamApp} SteamApp */

export const STEAM_DLC_URL =
  "https://store.steampowered.com/search/?sort_by=Price_ASC&maxprice=free&category1=21&specials=1&ndl=1&cc=us&l=english";

// GamerPower still lists codes from 2018; without an end date, only the age tells.
const STALE_AFTER_MS = 180 * 24 * 60 * 60 * 1000;

/** @param {Candidate} item @param {number} now */
export function isStaleOffer(item, now) {
  return !item.endsAt && (!item.addedAt || now - Date.parse(item.addedAt) > STALE_AFTER_MS);
}

/** Titles differ between the lists, so a Steam page is known by its app id. @param {{ url: string, store: string, title: string }} item */
export function dlcKey(item) {
  return String(steamAppIdIn(item.url) ?? `${item.store}\n${titleKey(item.title)}`);
}

/**
 * Steam's own list first, then what GamerPower adds.
 * @param {Candidate[]} steam @param {Candidate[]} gamerPower
 */
export function mergeDlc(steam, gamerPower) {
  /** @type {Map<string, Candidate>} */
  const byKey = new Map();
  for (const item of [...steam, ...gamerPower]) {
    const key = dlcKey(item);
    const kept = byKey.get(key);
    byKey.set(
      key,
      kept
        ? { ...kept, endsAt: kept.endsAt ?? item.endsAt, isEndDateOnly: true, addedAt: kept.addedAt ?? item.addedAt }
        : item,
    );
  }
  return [...byKey.values()];
}

/** @param {SteamApp} app @param {SteamApp | undefined} base */
function dlcDetails({ details: own }, base) {
  return {
    // Few players tag a DLC, so its game's tags follow
    tags: [...new Set([...own.tags, ...(base?.details.tags ?? [])])].slice(0, MOST_TAGS),
    usesAi: own.usesAi || base?.details.usesAi || null,
    isMature: own.isMature || (base?.details.isMature ?? own.isMature),
    positivePercent: own.positivePercent,
  };
}

/**
 * The item as the page shows it, or null when Steam charges for it again.
 * @param {Candidate} item
 * @param {Map<number, SteamApp>} apps The DLC and their games, by app id.
 * @param {any} published The item in the last /free-games.json, for a build that can't read Steam.
 * @returns {(Candidate & { kind: import("./model.mjs").DlcKind, baseGame: string | null }) | null}
 */
export function dlcItem(item, apps, published) {
  const appId = steamAppIdIn(item.url);
  const app = appId ? apps.get(appId) : undefined;
  if (!app) {
    const details = fillFromPublished(undefined, publishedDetails(published));
    const worth = item.worth ?? (appId ? priceOrNull(published?.normalPrice) : null);
    const isAlwaysFree = Boolean(appId) && published?.type === "always-free";
    return {
      ...item,
      worth,
      kind: worth ? "discount" : isAlwaysFree ? "always-free" : "code",
      baseGame: published?.baseGame ?? null,
      ...(appId && details ? { details } : {}),
    };
  }
  if (!app.isFree) return null;
  const base = app.parentId ? apps.get(app.parentId) : undefined;
  const worth = app.normalPrice ?? item.worth;
  return {
    ...item,
    title: app.name || item.title,
    kind: worth ? "discount" : "always-free",
    baseGame: base?.name || null,
    worth,
    imageUrl: app.imageUrl ?? item.imageUrl,
    ...(app.freeUntil ? { endsAt: app.freeUntil, isEndDateOnly: false } : {}),
    details: dlcDetails(app, base),
  };
}
