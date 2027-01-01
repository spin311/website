const API = "https://discord.com/api/v10";
const TIMEOUT_MS = 15_000;

export class DiscordError extends Error {
  /** @param {number} status @param {string} reason @param {number} [code] Discord's own error code. */
  constructor(status, reason, code) {
    super(`Discord answered ${status}: ${reason}`);
    this.name = "DiscordError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Calls Discord as the bot. Gives back the answer, or null when it has no body.
 * @param {{ token: string, fetch?: typeof globalThis.fetch, timeoutMs?: number }} options
 */
export function createCall({
  token,
  fetch = (...args) => globalThis.fetch(...args),
  timeoutMs = TIMEOUT_MS,
}) {
  /** @param {string} method @param {string} path @param {FormData | object} [body] */
  return async (method, path, body) => {
    const isForm = body instanceof FormData;
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Bot ${token}`,
        // The form Discord asks bots to use
        "user-agent": "DiscordBot (https://svitspindler.com, 1.0)",
        ...(body && !isForm ? { "content-type": "application/json" } : {}),
      },
      body: body && !isForm ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const answer = await response.json().catch(() => null);
      throw new DiscordError(response.status, answer?.message ?? "no reason given", answer?.code);
    }
    return response.status === 204 ? null : response.json();
  };
}

/**
 * The two calls a post needs, for one announcement channel.
 * @param {{ token: string, channelId: string, fetch?: typeof globalThis.fetch }} options
 */
export function createDiscord({ token, channelId, fetch }) {
  const call = createCall({ token, fetch });
  const messages = `/channels/${channelId}/messages`;

  return {
    /**
     * @param {object} message
     * @param {{ name: string, blob: Blob } | null} image
     * @returns {Promise<string>} The message's id.
     */
    async send(message, image) {
      const body = new FormData();
      body.set("payload_json", JSON.stringify(message));
      if (image) body.set("files[0]", image.blob, image.name);
      return (await call("POST", messages, body)).id;
    },

    /** Sends the message on to the servers that follow the channel. @param {string} messageId */
    async publish(messageId) {
      await call("POST", `${messages}/${messageId}/crosspost`);
    },
  };
}
