// Reads today's free games for the /free-games page. `npm run build` runs it before `vite build`;
// `npm run free-games` runs it alone for local development.
//
// Writes src/generated/free-games.json, the pictures into public/assets/free-games/ and the
// feeds public/free-games.json and .xml (all gitignored). Epic's games are why most people open the page, so the build fails without them
// and the host keeps the last good deploy. Another source that can't be read is named on the page,
// with its games kept from the last list.
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compressImage } from "./compress.mjs";
import {
  combineDetails,
  fillFromPublished,
  hasDetailsPage,
  isSameGame,
  pageDetails,
  parseSteamItems,
  publishedDetails,
  steamAppIdFromSearch,
  steamAppIdIn,
  steamItemsUrl,
  steamSearchUrl,
  worthOrSteamPrice,
} from "./details.mjs";
import { dlcItem, dlcKey, isStaleOffer, mergeDlc, STEAM_DLC_URL } from "./dlc.mjs";
import { EPIC_FEED_URL, parseEpic } from "./epic.mjs";
import { JSON_PATH, RSS_PATH, SITE_URL, toPublicJson, toRss } from "./feeds.mjs";
import { GAMERPOWER_EXTRAS_URL, GAMERPOWER_URL, parseGamerPower } from "./gamerpower.mjs";
import { GOG_HOMEPAGE_URL, parseGog } from "./gog.mjs";
import { recentlyEnded } from "./history.mjs";
import { downloadImage } from "./images.mjs";
import { resolveGiveawayLink } from "./links.mjs";
import { mergeGames } from "./merge.mjs";
import { dealsUrl, normalPrice, publishedPrice, steamAppId } from "./prices.mjs";
import { publishedFrom } from "./published.mjs";
import { shareImage } from "./shareImage.mjs";
import { parseSteam, STEAM_SEARCH_URL } from "./steam.mjs";
import { applyStorePage, hasReadablePage } from "./storePage.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA_FILE = path.join(root, "src", "generated", "free-games.json");
const PUBLIC_DIR = path.join(root, "public");
const IMAGE_DIR = path.join(PUBLIC_DIR, "assets", "free-games");
const SHARE_BASE = path.join(root, "scripts", "og", "free-games-base.png");
const IMAGE_PATH = "/assets/free-games";

const USER_AGENT = "Mozilla/5.0 (compatible; free-games-list/1.0)";
// CheapShark refuses names it finds generic; from Netlify that includes the one above.
const CHEAPSHARK_USER_AGENT = "FreeGamesList/1.0";
const TIMEOUT_MS = 20_000;
const RETRIES = 2;
// GamerPower asks for at most 10 requests a second: 4 workers that pause 0.4 s after each
// request stay under it.
const CONCURRENCY = 4;
const PAUSE_MS = 400;

// A store that keeps failing is left alone, or its timeouts would add up to a failed build.
const MOST_FAILURES = 3;
/** @type {Map<string, number>} */
const failuresByHost = new Map();

/** @param {string} url @param {string} accept @param {string} [userAgent] */
async function fetchText(url, accept, userAgent = USER_AGENT) {
  const { host } = new URL(url);
  const failures = failuresByHost.get(host) ?? 0;
  if (failures >= MOST_FAILURES) throw new Error(`skipped ${url}: ${host} keeps failing`);
  let lastError;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    try {
      const response = await fetch(url, {
        headers: { "user-agent": userAgent, accept },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = await response.text();
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${url}: ${body.slice(0, 200)}`);
      }
      failuresByHost.set(host, 0);
      return body;
    } catch (error) {
      lastError = error;
    }
  }
  failuresByHost.set(host, (failuresByHost.get(host) ?? 0) + 1);
  throw lastError;
}

const fetchJson = async (url, userAgent) =>
  JSON.parse(await fetchText(url, "application/json", userAgent));

/** @template T, R @param {T[]} items @param {(item: T) => Promise<R>} task @returns {Promise<R[]>} */
async function mapLimit(items, task) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return results;
}

// In priority order: a game two sources list keeps the first one's copy.
const SOURCES = [
  { name: "Epic Games", read: async (now) => parseEpic(await fetchJson(EPIC_FEED_URL), now) },
  { name: "Steam", read: async () => parseSteam(await fetchText(STEAM_SEARCH_URL, "text/html")) },
  { name: "GOG", read: async (now) => parseGog(await fetchText(GOG_HOMEPAGE_URL, "text/html"), now) },
  {
    name: "GamerPower",
    read: async (now) => {
      const games = parseGamerPower(await fetchJson(GAMERPOWER_URL), now);
      const linked = await mapLimit(games, (game) => resolveGiveawayLink(game));
      const followed = linked.filter((game, index) => game.url !== games[index].url).length;
      console.log(`free games: followed ${followed} of ${games.length} GamerPower links`);
      return linked;
    },
  },
];

/**
 * Reads games' own store pages: drops those the store charges for again and collects what the
 * page says about each game, by id. `unread` gets the ids of the pages that failed.
 */
async function readStorePages(games, now, unread) {
  /** @type {Map<string, import("./details.mjs").PageDetails>} */
  const pages = new Map();
  const checked = await mapLimit(games, async (game) => {
    if (!hasReadablePage(game) && !hasDetailsPage(game)) return game;
    try {
      const html = await fetchText(game.url, "text/html");
      if (hasDetailsPage(game)) pages.set(game.id, pageDetails(game.store, html));
      const current = hasReadablePage(game) ? applyStorePage(game, html, now) : game;
      if (!current) console.log(`free games: ${game.title} is no longer free on ${game.store}`);
      return current;
    } catch (error) {
      console.error(`free games: couldn't check ${game.title} on ${game.store}:`, error);
      unread.add(game.id);
      return game;
    }
  });
  return { games: checked.filter((game) => game !== null), pages };
}

/** Steam and GOG don't say when an offer began: use the first build that listed it. */
function withAddedTimes(games, published, now) {
  const known = new Map((published ?? []).map((game) => [game.id, game.addedAt]));
  return games.map((game) => ({
    ...game,
    addedAt: game.addedAt ?? known.get(game.id) ?? new Date(now).toISOString(),
  }));
}

/** The game's Steam app id: from a link to it, CheapShark's deals, or Steam's search. */
async function findSteamAppId(game, page, deals, unread) {
  const known = steamAppIdIn(game.url) ?? page?.steamAppId ?? steamAppId(game, deals);
  if (known) return known;
  try {
    return steamAppIdFromSearch(game.title, await fetchJson(steamSearchUrl(game.title)));
  } catch (error) {
    console.error(`free games: couldn't look up ${game.title} on Steam:`, error);
    unread.add(game.id);
    return null;
  }
}

/** Adds the normal prices and finds the games on Steam. A price that can't be read stays as published. */
async function addPrices(games, pages, published, unread) {
  /** @type {Map<string, number>} */
  const appIds = new Map();
  const priced = await mapLimit(games, async (game) => {
    const deals = await fetchJson(dealsUrl(game.title), CHEAPSHARK_USER_AGENT).catch((error) => {
      console.error(`free games: couldn't read the price of ${game.title}:`, error);
      return null;
    });
    const appId = await findSteamAppId(game, pages.get(game.id), deals, unread);
    if (appId) appIds.set(game.id, appId);
    const price = deals === null ? publishedPrice(game, published) : normalPrice(game, deals);
    return { ...game, worth: game.worth ?? (game.isStoreLink ? price : null) };
  });
  return { priced, appIds };
}

/** A game whose lookup failed keeps the details it was published with. */
async function addDetails(games, pages, appIds, published, unread) {
  /** @type {ReturnType<typeof parseSteamItems>} */
  let steam = new Map();
  try {
    steam = await readSteamApps([...new Set(appIds.values())]);
  } catch (error) {
    console.error("free games: couldn't read the games' details on Steam:", error);
    appIds.forEach((_, id) => unread.add(id));
  }
  const known = new Map((published?.games ?? []).map((game) => [game.id, publishedDetails(game)]));
  return games.map((game) => {
    const app = steam.get(appIds.get(game.id));
    const page = pages.get(game.id);
    const sameApp = app && isSameGame(game, page, app) ? app : undefined;
    const read = combineDetails(page, sameApp?.details);
    const details = unread.has(game.id) ? fillFromPublished(read, known.get(game.id)) : read;
    const freeUntil = steamAppIdIn(game.url) ? app?.freeUntil : null;
    return {
      ...game,
      worth: worthOrSteamPrice(game, sameApp),
      ...(details ? { details } : {}),
      ...(freeUntil ? { endsAt: freeUntil, isEndDateOnly: false } : {}),
    };
  });
}

/** @param {number[]} appIds @returns {Promise<Map<number, import("./details.mjs").SteamApp>>} */
async function readSteamApps(appIds) {
  return appIds.length ? parseSteamItems(await fetchJson(steamItemsUrl(appIds))) : new Map();
}

/** The DLC on Steam and the games they belong to; null when Steam can't tell. */
async function readDlcApps(items) {
  let dlc;
  try {
    dlc = await readSteamApps(items.map(({ url }) => steamAppIdIn(url)).filter(Boolean));
  } catch (error) {
    console.error("free games: couldn't read the DLC on Steam:", error);
    return null;
  }
  try {
    const parents = await readSteamApps([...new Set([...dlc.values()].map(({ parentId }) => parentId).filter(Boolean))]);
    return new Map([...parents, ...dlc]);
  } catch (error) {
    console.error("free games: couldn't read the games the DLC belong to:", error);
    return dlc;
  }
}

/** Free DLC and in-game items, and whether Steam could be read. */
async function readExtras(now, published) {
  const [steam, gamerPower] = await Promise.allSettled([
    fetchText(STEAM_DLC_URL, "text/html").then(parseSteam),
    fetchJson(GAMERPOWER_EXTRAS_URL).then((answer) => {
      const current = parseGamerPower(answer, now).filter((item) => !isStaleOffer(item, now));
      return mapLimit(current, (item) => resolveGiveawayLink(item));
    }),
  ]);
  const itemsOf = (result, source) => {
    if (result.status === "fulfilled") return result.value;
    console.error("free games: couldn't read a DLC list:", result.reason);
    return publishedFrom(source, published?.extras, now);
  };
  const listed = mergeDlc(itemsOf(steam, "Steam"), itemsOf(gamerPower, "GamerPower"));
  const apps = await readDlcApps(listed);
  const known = new Map((published?.extras ?? []).map((item) => [dlcKey(item), item]));
  const items = listed
    .map((item) => dlcItem(item, apps ?? new Map(), known.get(dlcKey(item))))
    .filter((item) => item !== null);
  const extras = await saveImages(withAddedTimes(mergeGames([items], now), published?.extras, now));
  return { extras, isSteamRead: steam.status === "fulfilled" && apps !== null };
}

/**
 * The published list, or null when there is none yet. Any other failure stops the build:
 * publishing without it would lose the history of ended games for good.
 */
async function readPublished() {
  const url = `${SITE_URL}${JSON_PATH}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (response.status === 404) return null;
  return fetchJson(url);
}

async function saveShareImage(games, now) {
  const pictures = games
    .filter((game) => game.image && game.isStoreLink)
    .filter((game) => !game.startsAt || Date.parse(game.startsAt) <= now)
    .map((game) => path.join(PUBLIC_DIR, game.image));
  await writeFile(path.join(IMAGE_DIR, "share.jpg"), await shareImage(SHARE_BASE, pictures));
}

/** @param {import("./model.mjs").FreeGameCandidate[]} games */
async function saveImages(games) {
  return mapLimit(games, async ({ imageUrl, ...game }) => {
    const downloaded = imageUrl ? await downloadImage(imageUrl) : null;
    if (!downloaded) return { ...game, image: null };
    // Our own copy was compressed by the build that published it
    const isOurs = imageUrl.startsWith(SITE_URL);
    const image = (isOurs ? null : await compressImage(downloaded)) ?? downloaded;
    const file = `${game.id}.${image.extension}`;
    await writeFile(path.join(IMAGE_DIR, file), image.bytes);
    return { ...game, image: `${IMAGE_PATH}/${file}` };
  });
}

async function main() {
  const now = Date.now();
  const results = await Promise.allSettled(SOURCES.map((source) => source.read(now)));
  const failedSources = SOURCES.filter((_, index) => results[index].status === "rejected").map(({ name }) => name);
  results.forEach((result, index) => {
    const { name } = SOURCES[index];
    if (result.status === "fulfilled") console.log(`free games: ${name} listed ${result.value.length}`);
    else console.error(`free games: couldn't read ${name}:`, result.reason);
  });
  if (failedSources.includes("Epic Games")) {
    throw new Error("Epic's feed couldn't be read, so the last deploy stays");
  }
  const published = await readPublished();
  const lists = results.map((result, index) => {
    if (result.status === "fulfilled") return result.value;
    const kept = publishedFrom(SOURCES[index].name, published?.games, now);
    console.log(`free games: kept ${kept.length} published games from ${SOURCES[index].name}`);
    return kept;
  });

  await rm(IMAGE_DIR, { recursive: true, force: true });
  await mkdir(IMAGE_DIR, { recursive: true });
  /** @type {Set<string>} */
  const unread = new Set();
  const [{ extras, isSteamRead }, { games: listed, pages }] = await Promise.all([
    readExtras(now, published),
    readStorePages(mergeGames(lists, now), now, unread),
  ]);
  const { priced, appIds } = await addPrices(mergeGames([listed], now), pages, published, unread);
  const detailed = await addDetails(priced, pages, appIds, published, unread);
  const games = await saveImages(withAddedTimes(mergeGames([detailed], now), published?.games, now));
  await saveShareImage(games, now);
  if (!isSteamRead && !failedSources.includes("Steam")) failedSources.push("Steam");
  /** @type {import("./model.mjs").FreeGamesData} */
  const data = {
    updatedAt: new Date(now).toISOString(),
    games,
    extras,
    past: recentlyEnded(published, games, now),
    failedSources,
  };
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
  await writeFile(path.join(PUBLIC_DIR, JSON_PATH), `${JSON.stringify(toPublicJson(data), null, 2)}\n`);
  await writeFile(path.join(PUBLIC_DIR, RSS_PATH), toRss(data));
  const pictures = games.filter((game) => game.image).length;
  const tagged = games.filter((game) => game.details?.tags.length).length;
  const paid = extras.filter((dlc) => dlc.kind === "discount").length;
  console.log(`free games: ${paid} of ${extras.length} DLC and items normally cost money`);
  console.log(`free games: wrote ${games.length} games (${pictures} with a picture, ${tagged} with tags)`);
}

main().catch((error) => {
  console.error("free games:", error);
  process.exit(1);
});
