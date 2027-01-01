import { beforeAll, describe, expect, it, vi } from "vitest";

import { DiscordError } from "../../scripts/discord/api.mjs";
import { answerInteraction } from "../../scripts/discord/interactions.mjs";
import { NOW, publicGame, publicList } from "./fixtures/discord/publicGame";
import { discordSigner } from "./fixtures/discord/signed";

const MANAGE = String((1 << 29) | (1 << 10));
const VIEW_ONLY = String(1 << 10);
const OURS = { id: "w1", type: 2, source_channel: { id: "42" } };
let signer: Awaited<ReturnType<typeof discordSigner>>;

beforeAll(async () => {
  signer = await discordSigner();
});

type Call = (method: string, path: string, body?: object) => Promise<unknown>;

/** Sends one command and gives back the answer, and the calls made to Discord. */
async function command(
  name: string,
  {
    webhooks = [] as object[],
    permissions = MANAGE,
    appPermissions = MANAGE,
    failWith = null as Error | null,
    earlyAnswers = 0,
    readList = () => Promise.resolve<unknown>(publicList([publicGame()])),
  } = {},
) {
  const isAboutChannel = name !== "free-games";
  const interaction = {
    type: 2,
    token: "reply-1",
    data: {
      name,
      options: isAboutChannel ? [{ name: "channel", value: "77" }] : [],
      resolved: {
        channels: {
          "77": { id: "77", permissions, app_permissions: appPermissions },
        },
      },
    },
  };
  let early = earlyAnswers;
  const call = vi.fn<Call>((method) => {
    if (method === "PATCH" && early > 0) {
      early -= 1;
      return Promise.reject(new DiscordError(404, "Unknown Webhook", 10015));
    }
    if (method === "GET") {
      return Promise.resolve(webhooks);
    }
    if (method === "POST" && failWith) {
      return Promise.reject(failWith);
    }
    return Promise.resolve(null);
  });
  const work: Promise<unknown>[] = [];
  const response = await answerInteraction({
    request: await signer.signed(interaction),
    publicKey: signer.publicKey,
    appId: "9",
    sourceId: "42",
    call,
    readList,
    waitUntil: (promise) => work.push(promise),
    now: NOW,
    sleep: () => Promise.resolve(),
  });
  await Promise.all(work);
  const answers = call.mock.calls.filter(([method]) => method === "PATCH");
  const answer = answers.at(-1);
  return {
    first: (await response.json()) as {
      type: number;
      data: { flags?: number; content?: string };
    },
    calls: call.mock.calls.length,
    answers: answers.length,
    changes: call.mock.calls
      .filter(([method]) => method === "POST" || method === "DELETE")
      .map((made) => made.filter((part) => part !== undefined)),
    answerPath: answer?.[1],
    answer: (answer?.[2] as { content: string } | undefined)?.content,
  };
}

describe("who may talk to the bot", () => {
  const options = {
    appId: "9",
    sourceId: "42",
    call: vi.fn<Call>(),
    readList: vi.fn(),
    waitUntil: vi.fn(),
    now: NOW,
  };

  it("answers Discord's test message", async () => {
    const { publicKey, signed } = signer;
    const request = await signed({ type: 1 });

    const response = await answerInteraction({
      ...options,
      publicKey,
      request,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ type: 1 });
  });

  it("refuses a changed, unsigned or wrongly signed request", async () => {
    const { publicKey, signed } = signer;
    const changed = await signed({ type: 1 }, '{"type":2}');
    const unsigned = new Request("https://svitspindler.com/", {
      method: "POST",
      body: '{"type":1}',
    });
    const garbled = await signed({ type: 1 });
    garbled.headers.set("x-signature-ed25519", "zz");
    const stranger = await (await discordSigner()).signed({ type: 1 });

    for (const request of [changed, unsigned, garbled, stranger]) {
      const response = await answerInteraction({
        ...options,
        publicKey,
        request,
      });
      expect(response.status).toBe(401);
    }
  });
});

describe("/free-games", () => {
  it("shows the list to everyone in the channel", async () => {
    const { first } = await command("free-games");

    expect(first).toMatchObject({
      type: 4,
      data: { embeds: [{ title: "Free games right now" }] },
    });
    expect(first.data.flags).toBeUndefined();
  });

  it("says so when the list can't be read", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    const { first } = await command("free-games", {
      readList: () => Promise.reject(new Error("HTTP 500")),
    });

    expect(first.data).toMatchObject({
      content: expect.stringContaining("Something went wrong") as string,
      flags: 64,
    });
  });
});

describe("/free-games-follow", () => {
  it("makes the channel follow ours and tells only that person", async () => {
    const result = await command("free-games-follow");

    expect(result.first).toEqual({ type: 5, data: { flags: 64 } });
    expect(result.changes).toEqual([
      ["POST", "/channels/42/followers", { webhook_channel_id: "77" }],
    ]);
    expect(result.answerPath).toBe("/webhooks/9/reply-1/messages/@original");
    expect(result.answer).toContain("Done.");
  });

  it("doesn't follow twice", async () => {
    const { changes, answer } = await command("free-games-follow", {
      webhooks: [OURS],
    });

    expect(changes).toEqual([]);
    expect(answer).toContain("already");
  });

  it("changes nothing without the rights in that channel", async () => {
    const person = await command("free-games-follow", {
      permissions: VIEW_ONLY,
    });
    const bot = await command("free-games-follow", {
      appPermissions: VIEW_ONLY,
    });

    // Answered at once: a later answer could overtake the "thinking" reply
    expect(person.calls).toBe(0);
    expect(person.first).toMatchObject({ type: 4, data: { flags: 64 } });
    expect(person.first.data.content).toContain("You need the Manage Webhooks");
    expect(bot.calls).toBe(0);
    expect(bot.first.data.content).toContain("I need the View Channel");
  });

  it("answers again when Discord wasn't ready, but not forever", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    const late = await command("free-games-follow", { earlyAnswers: 1 });
    const never = await command("free-games-follow", { earlyAnswers: 9 });

    expect(late.answers).toBe(2);
    expect(late.answer).toContain("Done.");
    expect(never.answers).toBe(3);
  });

  it("explains a full channel, and any other trouble in general words", async () => {
    vi.spyOn(console, "error")
      .mockImplementationOnce(() => undefined)
      .mockImplementationOnce(() => undefined);
    const full = await command("free-games-follow", {
      failWith: new DiscordError(400, "Maximum reached", 30007),
    });
    const other = await command("free-games-follow", {
      failWith: new DiscordError(500, "Internal detail"),
    });

    const refused = await command("free-games-follow", {
      failWith: new DiscordError(403, "Missing Permissions", 50013),
    });

    expect(refused.answer).toContain("Manage Webhooks");
    expect(full.answer).toContain("most webhooks");
    expect(other.answer).toContain("Something went wrong");
    expect(other.answer).not.toContain("Internal detail");
  });
});

describe("/free-games-stop", () => {
  it("removes our posts and nobody else's", async () => {
    const { changes, answer } = await command("free-games-stop", {
      webhooks: [
        { id: "w0", type: 1 },
        { id: "w2", type: 2, source_channel: { id: "43" } },
        // Discord leaves the source out when it was deleted
        { id: "w3", type: 2 },
        OURS,
      ],
    });

    expect(changes).toEqual([["DELETE", "/webhooks/w1"]]);
    expect(answer).toContain("no longer posted");
  });

  it("says when there is nothing to stop, and needs the rights too", async () => {
    const none = await command("free-games-stop");
    const refused = await command("free-games-stop", {
      webhooks: [OURS],
      permissions: VIEW_ONLY,
    });

    expect(none.answer).toContain("under Integrations");
    expect(refused.calls).toBe(0);
  });
});
