// Reads today's free games for the /free-games page. `npm run build` runs it before `vite build`;
// `npm run free-games` runs it alone for local development.
//
// Writes src/generated/free-games.json and the pictures into public/assets/free-games/ (both
// gitignored). Epic's games are why most people open the page, so the build fails without them
// and Netlify keeps the last good deploy. Another source that can't be read is named on the page.
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compressImage } from "./compress.mjs";
import { EPIC_FEED_URL, parseEpic } from "./epic.mjs";
import { GAMERPOWER_URL, parseGamerPower } from "./gamerpower.mjs";
import { GOG_HOMEPAGE_URL, parseGog } from "./gog.mjs";
import { downloadImage } from "./images.mjs";
import { resolveGiveawayLink } from "./links.mjs";
import { mergeGames } from "./merge.mjs";
import { parseSteam, STEAM_SEARCH_URL } from "./steam.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA_FILE = path.join(root, "src", "generated", "free-games.json");
const IMAGE_DIR = path.join(root, "public", "assets", "free-games");
const IMAGE_PATH = "/assets/free-games";

const USER_AGENT = "Mozilla/5.0 (compatible; free-games-list/1.0)";
const TIMEOUT_MS = 20_000;
const RETRIES = 2;
// GamerPower asks for at most 10 requests a second: 4 workers that pause 0.4 s after each
// request stay under it.
const CONCURRENCY = 4;
const PAUSE_MS = 400;

/** @param {string} url @param {string} accept */
async function fetchText(url, accept) {
  let lastError;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    try {
      const response = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const fetchJson = async (url) => JSON.parse(await fetchText(url, "application/json"));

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

/** @param {import("./model.mjs").FreeGameCandidate[]} games */
async function saveImages(games) {
  await rm(IMAGE_DIR, { recursive: true, force: true });
  await mkdir(IMAGE_DIR, { recursive: true });
  return mapLimit(games, async ({ imageUrl, ...game }) => {
    const downloaded = imageUrl ? await downloadImage(imageUrl) : null;
    if (!downloaded) return { ...game, image: null };
    const image = (await compressImage(downloaded)) ?? downloaded;
    const file = `${game.id}.${image.extension}`;
    await writeFile(path.join(IMAGE_DIR, file), image.bytes);
    return { ...game, image: `${IMAGE_PATH}/${file}` };
  });
}

async function main() {
  const now = Date.now();
  const results = await Promise.allSettled(SOURCES.map((source) => source.read(now)));
  const failedSources = [];
  const lists = [];
  results.forEach((result, index) => {
    const { name } = SOURCES[index];
    if (result.status === "fulfilled") {
      lists.push(result.value);
      console.log(`free games: ${name} listed ${result.value.length}`);
    } else {
      failedSources.push(name);
      console.error(`free games: couldn't read ${name}:`, result.reason);
    }
  });
  if (failedSources.includes("Epic Games")) {
    throw new Error("Epic's feed couldn't be read, so the last deploy stays");
  }

  const games = await saveImages(mergeGames(lists, now));
  /** @type {import("./model.mjs").FreeGamesData} */
  const data = { updatedAt: new Date(now).toISOString(), games, failedSources };
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`);
  const pictures = games.filter((game) => game.image).length;
  console.log(`free games: wrote ${games.length} games (${pictures} with a picture)`);
}

main().catch((error) => {
  console.error("free games:", error);
  process.exit(1);
});
