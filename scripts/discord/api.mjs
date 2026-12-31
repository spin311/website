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
 * The two calls a post needs, for one announcement channel.
 * @param {{ token: string, channelId: string, fetch?: typeof globalThis.fetch }} options
 */
export function createDiscord({ token, channelId, fetch = (...args) => globalThis.fetch(...args) }) {
  /** @param {string} path @param {FormData} [body] */
  async function post(path, body) {
    const response = await fetch(`${API}/channels/${channelId}/messages${path}`, {
      method: "POST",
      headers: {
        authorization: `Bot ${token}`,
        // The form Discord asks bots to use
        "user-agent": "DiscordBot (https://svitspindler.com, 1.0)",
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const answer = await response.json().catch(() => null);
      throw new DiscordError(response.status, answer?.message ?? "no reason given", answer?.code);
    }
    return response.json();
  }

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
      return (await post("", body)).id;
    },

    /** Sends the message on to the servers that follow the channel. @param {string} messageId */
    async publish(messageId) {
      await post(`/${messageId}/crosspost`);
    },
  };
}
