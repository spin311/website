import { describe, expect, it, vi } from "vitest";

import {
  createCall,
  createDiscord,
  DiscordError,
} from "../../scripts/discord/api.mjs";

const MESSAGE = { allowed_mentions: { parse: [] }, embeds: [] };

function discordAnswering(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response);
  const discord = createDiscord({ token: "test-key", channelId: "42", fetch });
  return { discord, fetch };
}

describe("Discord's API", () => {
  it("sends the message with its picture and gives back the id", async () => {
    const { discord, fetch } = discordAnswering(Response.json({ id: "7" }));
    const image = { name: "game.webp", blob: new Blob(["x"]) };

    await expect(discord.send(MESSAGE, image)).resolves.toBe("7");

    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("https://discord.com/api/v10/channels/42/messages");
    expect(new Headers(options?.headers).get("authorization")).toBe(
      "Bot test-key",
    );
    const body = options?.body as FormData;
    expect(JSON.parse(body.get("payload_json") as string)).toEqual(MESSAGE);
    expect((body.get("files[0]") as File).name).toBe("game.webp");
  });

  it("publishes a message to the servers that follow the channel", async () => {
    const { discord, fetch } = discordAnswering(Response.json({ id: "7" }));

    await discord.publish("7");

    expect(fetch.mock.calls[0][0]).toBe(
      "https://discord.com/api/v10/channels/42/messages/7/crosspost",
    );
    expect(fetch.mock.calls[0][1]?.method).toBe("POST");
  });

  it("sends other calls as JSON and accepts an empty answer", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const call = createCall({ token: "test-key", fetch });

    await expect(call("PUT", "/x", { a: 1 })).resolves.toBeNull();

    const options = fetch.mock.calls[0][1];
    expect(new Headers(options?.headers).get("content-type")).toBe(
      "application/json",
    );
    expect(options?.body).toBe('{"a":1}');
  });

  it("reports the status and Discord's reason, never the token", async () => {
    const { discord } = discordAnswering(
      Response.json(
        { message: "Missing Access", code: 50001 },
        { status: 403 },
      ),
    );

    const error: unknown = await discord.publish("7").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DiscordError);
    expect(error).toMatchObject({ status: 403, code: 50001 });
    expect(String(error)).toContain("Missing Access");
    expect(String(error)).not.toContain("test-key");
  });
});
