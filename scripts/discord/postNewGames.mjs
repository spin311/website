import { DiscordError } from "./api.mjs";
import { buildMessage } from "./message.mjs";
import { gameKey, postableGames } from "./pickGames.mjs";

// Discord allows 10 publishes an hour in a channel, and this runs once an hour
const MOST_PER_RUN = 8;
const KEEP_SECONDS = 60 * 24 * 60 * 60;
const REFRESH_MS = 24 * 60 * 60 * 1000;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const ALREADY_PUBLISHED = 40033;
// Cloudflare's KV refuses a second write to the same key within a second
const BETWEEN_WRITES_MS = 1100;

/**
 * What is remembered about a game. No message id means it was already free at the first run.
 * @typedef {{ messageId: string | null, isPublished: boolean, seenAt: number }} Entry
 */

/**
 * Posts the games that weren't posted before and publishes them to the following servers.
 * The first run in a channel only remembers what is already free.
 * @param {{
 *   list: any,
 *   store: {
 *     get: (key: string) => Promise<string | null>,
 *     put: (key: string, value: string, options?: { expirationTtl: number }) => Promise<void>,
 *   },
 *   channelId: string,
 *   discord: {
 *     send: (message: object, image: { name: string, blob: Blob } | null) => Promise<string>,
 *     publish: (messageId: string) => Promise<void>,
 *   },
 *   readImage: (url: string) => Promise<Blob>,
 *   now: number,
 *   sleep?: (ms: number) => Promise<unknown>,
 * }} options
 * @returns {Promise<{ posted: number, published: number }>}
 */
export async function postNewGames({
  list,
  store,
  channelId,
  discord,
  readImage,
  now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  const games = postableGames(list, now);
  const startedKey = `${channelId}:started`;
  /** @param {string} key @param {Omit<Entry, "seenAt">} entry */
  const remember = (key, { messageId, isPublished }) =>
    store.put(key, JSON.stringify({ messageId, isPublished, seenAt: now }), {
      expirationTtl: KEEP_SECONDS,
    });

  if (!(await store.get(startedKey))) {
    // A source that failed now would bring its old games as new ones later
    if (list.failedSources?.length) {
      console.log(`discord: first run waits for ${list.failedSources.join(", ")}`);
      return { posted: 0, published: 0 };
    }
    for (const game of games) {
      await remember(`${channelId}:${gameKey(game)}`, { messageId: null, isPublished: true });
    }
    await store.put(startedKey, new Date(now).toISOString());
    return { posted: 0, published: 0 };
  }

  /** @param {import("./pickGames.mjs").PublicGame} game */
  async function send(game) {
    const image = await imageOf(game, readImage);
    return discord.send(buildMessage(game, image?.name ?? null), image);
  }

  const result = { posted: 0, published: 0 };
  const errors = [];
  let handled = 0;
  // Posting without being able to remember it would repeat the post every hour
  let isWritable = false;
  for (const game of games) {
    const key = `${channelId}:${gameKey(game)}`;
    const saved = await store.get(key);
    /** @type {Entry | null} */
    const entry = saved ? JSON.parse(saved) : null;
    if (entry?.isPublished) {
      if (now - entry.seenAt >= REFRESH_MS) await remember(key, entry);
      continue;
    }
    if (handled >= MOST_PER_RUN) continue;
    handled += 1;
    try {
      let messageId = entry?.messageId;
      if (!messageId) {
        if (!isWritable) {
          await store.put(`${channelId}:lastPost`, new Date(now).toISOString());
          isWritable = true;
        }
        messageId = await send(game);
        await remember(key, { messageId, isPublished: false });
        result.posted += 1;
        await sleep(BETWEEN_WRITES_MS);
      }
      if (await publishIfThere(discord, messageId)) result.published += 1;
      await remember(key, { messageId, isPublished: true });
    } catch (error) {
      errors.push(error);
      // A refused game says nothing about the next one; any other error does
      if (!(error instanceof DiscordError) || error.status !== BAD_REQUEST) break;
    }
  }
  if (errors.length) throw new Error(errors.map((error) => error.message).join("; "));
  return result;
}

/** False when there is nothing left to publish: a moderator deleted the message or published it. */
async function publishIfThere(discord, messageId) {
  try {
    await discord.publish(messageId);
    return true;
  } catch (error) {
    const isSettled =
      error instanceof DiscordError &&
      (error.status === NOT_FOUND || error.code === ALREADY_PUBLISHED);
    if (isSettled) return false;
    throw error;
  }
}

/** The picture, or null: a post without one is better than none. */
async function imageOf(game, readImage) {
  if (!game.image) return null;
  try {
    const name = new URL(game.image).pathname.split("/").pop();
    return { name, blob: await readImage(game.image) };
  } catch (error) {
    console.warn(`discord: no picture for ${game.title}: ${error.message}`);
    return null;
  }
}
