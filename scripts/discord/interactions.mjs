import { DiscordError } from "./api.mjs";
import { followChannel, missingRights, stopChannel } from "./followChannel.mjs";
import { listReply } from "./listReply.mjs";

const PING = 1;
const COMMAND = 2;
const PONG = 1;
const REPLY = 4;
const REPLY_LATER = 5;
const ONLY_FOR_THEM = 64;
const TROUBLE = "Something went wrong. Please try again in a few minutes.";
/** Discord's error codes that waiting doesn't fix. */
const REASONS = {
  50001: "I can't see that channel. Give me the View Channel permission there, then try again.",
  50013: "I need the Manage Webhooks permission in that channel. Add it, then try again.",
  60003: "This server asks for two-factor login, and Discord refused me because of it.",
};
const NOT_FOUND = 404;
const ANSWER_TRIES = 3;
const BETWEEN_TRIES_MS = 1000;

const CHANNEL_COMMANDS = { "free-games-follow": followChannel, "free-games-stop": stopChannel };

const KEY_BYTES = 32;
const SIGNATURE_BYTES = 64;

/** @param {string} hex @param {number} length */
function bytes(hex, length) {
  if (hex.length !== length * 2 || !/^[\da-f]+$/i.test(hex)) return null;
  return Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
}

/**
 * Whether Discord sent this. Anyone can reach the address, so nothing is read before this.
 * @param {Headers} headers @param {string} body @param {string} publicKey
 */
export async function isFromDiscord(headers, body, publicKey) {
  const signature = bytes(headers.get("x-signature-ed25519") ?? "", SIGNATURE_BYTES);
  const timestamp = headers.get("x-signature-timestamp");
  const rawKey = bytes(publicKey, KEY_BYTES);
  if (!signature || !timestamp || !rawKey) return false;
  const key = await crypto.subtle.importKey("raw", rawKey, "Ed25519", false, ["verify"]);
  return crypto.subtle.verify("Ed25519", key, signature, new TextEncoder().encode(timestamp + body));
}

const quietReply = (content) => ({ type: REPLY, data: { content, flags: ONLY_FOR_THEM } });

/**
 * Answers one command sent by Discord.
 * @param {{
 *   request: Request,
 *   publicKey: string,
 *   appId: string,
 *   sourceId: string,
 *   call: (method: string, path: string, body?: object) => Promise<any>,
 *   readList: () => Promise<any>,
 *   waitUntil: (work: Promise<unknown>) => void,
 *   now: number,
 *   sleep?: (ms: number) => Promise<unknown>,
 * }} options
 * @returns {Promise<Response>}
 */
export async function answerInteraction(options) {
  const { request, publicKey } = options;
  const body = await request.text();
  if (!(await isFromDiscord(request.headers, body, publicKey))) {
    return new Response("Invalid request signature", { status: 401 });
  }
  const interaction = JSON.parse(body);
  if (interaction.type === PING) return Response.json({ type: PONG });
  if (interaction.type !== COMMAND) return new Response("Unknown interaction", { status: 400 });
  return Response.json(await answerCommand(interaction, options));
}

/** Fills in the answer Discord is showing as "thinking". */
async function sendAnswer({ call, path, content, sleep }) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await call("PATCH", path, { content, allowed_mentions: { parse: [] } });
      return;
    } catch (error) {
      // Our first reply may still be on its way to Discord
      const isEarly = error instanceof DiscordError && error.status === NOT_FOUND;
      if (!isEarly || attempt === ANSWER_TRIES) throw error;
      await sleep(BETWEEN_TRIES_MS);
    }
  }
}

async function answerCommand(
  interaction,
  {
    appId,
    sourceId,
    call,
    readList,
    waitUntil,
    now,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  },
) {
  const { name, options = [], resolved } = interaction.data;
  const option = (wanted) => options.find((given) => given.name === wanted)?.value ?? null;

  if (name === "free-games") {
    try {
      return { type: REPLY, data: listReply(await readList(), option("store"), now) };
    } catch (error) {
      console.error(`discord: /free-games failed: ${error.message}`);
      return quietReply(TROUBLE);
    }
  }

  const run = CHANNEL_COMMANDS[name];
  const channel = resolved?.channels?.[option("channel")];
  if (!run || !channel) return quietReply(TROUBLE);
  const missing = missingRights(channel);
  if (missing) return quietReply(missing);

  // Discord wants an answer within 3 seconds, and this makes up to three calls first
  const work = run({ call, channel, sourceId })
    .catch((error) => {
      console.error(`discord: /${name} failed: ${error.message}`);
      return REASONS[error.code] ?? TROUBLE;
    })
    .then((content) =>
      sendAnswer({
        call,
        path: `/webhooks/${appId}/${interaction.token}/messages/@original`,
        content,
        sleep,
      }),
    )
    .catch((error) => console.error(`discord: no answer to /${name}: ${error.message}`));
  waitUntil(work);
  return { type: REPLY_LATER, data: { flags: ONLY_FOR_THEM } };
}
