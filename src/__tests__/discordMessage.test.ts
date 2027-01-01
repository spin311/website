import { describe, expect, it } from "vitest";

import { buildMessage } from "../../scripts/discord/message.mjs";
import { publicGame } from "./fixtures/discord/publicGame";

const lines = (overrides: Parameters<typeof publicGame>[0] = {}) =>
  buildMessage(publicGame(overrides), null).embeds[0].description.split("\n");

const CHROME =
  "https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk?utm_source=discord";
const FIREFOX =
  "https://addons.mozilla.org/firefox/addon/free-game-claime-steam-epic/?utm_source=discord";

describe("the Discord post", () => {
  it("names the game, the store, the end and the price, then links on", () => {
    expect(buildMessage(publicGame(), "game.webp")).toEqual({
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: "Another Crab's Treasure",
          url: "https://store.epicgames.com/p/another-crabs-treasure-643c46",
          description: [
            "Free on Epic Games until <t:1798732800:f> (normally $29.99)",
            "",
            "[Claim it on Epic Games](https://store.epicgames.com/p/another-crabs-treasure-643c46)",
            "All free games right now: [svitspindler.com/free-games](https://svitspindler.com/free-games?utm_source=discord)",
            "",
            `Free Game Claimer claims free games for you: [Chrome](${CHROME}) · [Firefox](${FIREFOX})`,
          ].join("\n"),
          image: { url: "attachment://game.webp" },
        },
      ],
    });
  });

  it("says only what the list knows", () => {
    expect(lines({ endsAt: null, normalPrice: null })[0]).toBe(
      "Free on Epic Games",
    );
    expect(lines({ devices: "Android, iOS" })[0]).toBe(
      "Free on Epic Games (Android, iOS) until <t:1798732800:f> (normally $29.99)",
    );
    expect(buildMessage(publicGame(), null).embeds[0]).not.toHaveProperty(
      "image",
    );
  });

  it("writes a last day as text, so no time zone moves it to the next day", () => {
    expect(
      lines({ endsAt: "2027-01-02T23:59:59.000Z", isEndDateOnly: true })[0],
    ).toBe("Free on Epic Games until 2 January (normally $29.99)");
  });

  it("credits GamerPower for the games it found", () => {
    const last = "Found through [GamerPower](https://www.gamerpower.com)";

    expect(lines({ id: "gp-3555" }).at(-1)).toBe(last);
    expect(lines()).not.toContain(last);
  });

  it("doesn't let the list's device text add a link", () => {
    expect(lines({ devices: "[Claim](https://bad.example)" })[0]).toContain(
      "(\\[Claim\\](https://bad.example))",
    );
  });

  it("shows a title as written and within Discord's limit", () => {
    const title = (text: string) =>
      buildMessage(publicGame({ title: text }), null).embeds[0].title;

    expect(title("*Dave_the_Diver* [Demo]")).toBe(
      "\\*Dave\\_the\\_Diver\\* \\[Demo\\]",
    );
    expect(title("*".repeat(400)).length).toBeLessThanOrEqual(256);
  });
});
