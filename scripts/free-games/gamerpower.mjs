// GamerPower's giveaways API, for the stores we don't read ourselves (itch.io, IndieGala, STOVE,
// key giveaways and more). Its terms ask for an active link to gamerpower.com, which the page has.
import { httpsUrl, isoOrNull, slugId } from "./model.mjs";

export const GAMERPOWER_URL = "https://www.gamerpower.com/api/giveaways?type=game";
export const GAMERPOWER_EXTRAS_URL = "https://www.gamerpower.com/api/giveaways?type=loot";

/** Checked in order against the title's label, then the platforms. */
const STORES = [
  { name: "Epic Games", pattern: /epic/i, hosts: ["store.epicgames.com"] },
  { name: "Steam", pattern: /steam/i, hosts: ["store.steampowered.com"] },
  { name: "GOG", pattern: /\bgog\b/i, hosts: ["gog.com"] },
  { name: "Prime Gaming", pattern: /prime/i, hosts: ["gaming.amazon.com", "luna.amazon.com"] },
  { name: "IndieGala", pattern: /indiegala/i, hosts: ["indiegala.com"] },
  { name: "itch.io", pattern: /itch\.?io/i, hosts: ["itch.io"] },
  { name: "STOVE", pattern: /stove/i, hosts: ["onstove.com"] },
  { name: "Ubisoft", pattern: /ubisoft/i, hosts: ["ubisoft.com"] },
  { name: "Battle.net", pattern: /battle\.?net/i, hosts: ["battle.net"] },
  { name: "Meta", pattern: /\b(rift|quest|oculus|meta)\b/i, hosts: ["meta.com", "oculus.com"] },
];

/** Platforms that name a store or a PC, not a device worth mentioning. */
const PC_PLATFORMS =
  /^(pc|steam|epic games store|gog|itch\.?io|drm-free|ubisoft|battle\.net|origin|ea app|indiegala)$/i;

// "Dwarven Realms (Steam) Key Giveaway" -> label "Steam"
const TITLE_LABEL = /\s*\(([^()]*)\)\s*(?:(?:dlc|key|bonus)\s+)*giveaway\s*$/i;

/** @param {string} raw */
function cleanTitle(raw) {
  return raw.replace(TITLE_LABEL, "").replace(/\s+giveaway\s*$/i, "").trim();
}

/** @param {string} label @param {string} platforms */
function storeName(label, platforms) {
  for (const text of [label, platforms]) {
    const store = STORES.find((candidate) => candidate.pattern.test(text));
    if (store) return store.name;
  }
  return label.trim() || "Other";
}

/** @param {string} platforms */
function deviceNote(platforms) {
  const devices = platforms
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && !PC_PLATFORMS.test(part));
  if (!devices.length) return null;
  const isOnPc = platforms.split(",").some((part) => part.trim().toUpperCase() === "PC");
  return [...(isOnPc ? ["PC"] : []), ...devices].join(", ");
}

/** GamerPower gives "2026-12-24 23:59:00" without a zone: keep the day, end it in UTC. */
function lastDay(value) {
  const day = typeof value === "string" ? /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] : undefined;
  return day ? isoOrNull(`${day}T23:59:59Z`) : null;
}

/** "2026-12-23 11:04:56", without a zone, read as UTC. @param {unknown} value */
function addedTime(value) {
  return typeof value === "string" ? isoOrNull(`${value.replace(" ", "T")}Z`) : null;
}

/**
 * True when the link is on the store itself, not a giveaway site in between.
 * @param {string} store
 * @param {string} url
 */
export function isOnStore(store, url) {
  const hosts = STORES.find((candidate) => candidate.name === store)?.hosts ?? [];
  const hostname = new URL(url).hostname;
  return hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

/**
 * @param {any} entry
 * @returns {import("./model.mjs").FreeGameCandidate | null}
 */
function toCandidate(entry) {
  if (!entry || typeof entry !== "object" || entry.status !== "Active") return null;
  const rawTitle = typeof entry.title === "string" ? entry.title : "";
  const title = cleanTitle(rawTitle);
  const url = httpsUrl(entry.open_giveaway_url);
  const id = Number.isInteger(entry.id) ? slugId("gp", entry.id) : "";
  if (!title || !url || !id) return null;
  const label = TITLE_LABEL.exec(rawTitle)?.[1] ?? "";
  const platforms = typeof entry.platforms === "string" ? entry.platforms : "";
  return {
    id,
    title,
    store: storeName(label, platforms),
    isStoreLink: false,
    url,
    imageUrl: httpsUrl(entry.image) ?? httpsUrl(entry.thumbnail),
    // Its prices are often wrong; prices.mjs and storePage.mjs find the real one.
    worth: null,
    platforms: deviceNote(platforms),
    startsAt: null,
    endsAt: lastDay(entry.end_date),
    isEndDateOnly: true,
    addedAt: addedTime(entry.published_date),
  };
}

/**
 * Active game giveaways, newest first as GamerPower lists them, without ones that have ended.
 * @param {unknown} answer
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function parseGamerPower(answer, now) {
  if (!Array.isArray(answer)) throw new Error("GamerPower's answer isn't a list of giveaways");
  return answer
    .map(toCandidate)
    .filter((game) => game !== null)
    .filter((game) => !game.endsAt || Date.parse(game.endsAt) > now);
}
