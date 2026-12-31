import { describe, expect, it } from "vitest";

import { listReply } from "../../scripts/discord/listReply.mjs";
import { NOW, publicGame, publicList } from "./fixtures/discord/publicGame";

const embed = (
  games: ReturnType<typeof publicGame>[],
  store: string | null = null,
) => listReply(publicList(games), store, NOW).embeds[0];

describe("the answer to /free-games", () => {
  it("lists Epic Games, Steam and GOG first, then what ends first", () => {
    const game = (title: string, store: string, endsAt: string | null) =>
      publicGame({ title, store, endsAt, normalPrice: null });
    const later = "2027-01-05T16:00:00.000Z";
    const soon = "2027-01-01T16:00:00.000Z";

    const { description } = embed([
      game("Itch", "itch.io", soon),
      game("Gog", "GOG", soon),
      game("Endless", "Epic Games", null),
      game("Later", "Epic Games", later),
      game("Soon", "Epic Games", soon),
    ]);

    const order = [...description.matchAll(/^\[(\w+)\]/gm)].map((m) => m[1]);
    expect(order).toEqual(["Soon", "Later", "Endless", "Gog", "Itch"]);
  });

  it("gives the link, end and price, then leads to the list and extension", () => {
    const { description } = embed([publicGame({ title: "A *B* [C]" })]);

    expect(description.split("\n")[0]).toBe(
      "[A \\*B\\* \\[C\\]](https://store.epicgames.com/p/another-crabs-treasure-643c46) on Epic Games until <t:1798732800:f>, normally $29.99",
    );
    expect(description).toContain("free-games?utm_source=discord-bot");
    expect(description).toContain(
      "mndghaafpgiinfecbbbcppppiblmjepk?utm_source=discord-bot",
    );
    expect(description).not.toContain("GamerPower");
  });

  it("says which devices a game is for", () => {
    const { description } = embed([publicGame({ devices: "Android, iOS" })]);

    expect(description).toContain("on Epic Games (Android, iOS) until");
  });

  it("shows one store, and says so when it has nothing", () => {
    const games = [publicGame({ title: "Epic" })];

    expect(embed(games, "Epic Games").description).toContain("[Epic]");
    expect(embed(games, "GOG").title).toBe("Free on GOG right now");
    expect(embed(games, "GOG").description).toContain(
      "Nothing is free on GOG right now.",
    );
  });

  it("leaves out mature games and what hasn't started", () => {
    const { description } = embed([
      publicGame({ title: "Adult", isMature: true }),
      publicGame({ title: "Mystery Game 16" }),
    ]);

    expect(description).toContain("Nothing is free right now.");
  });

  it("stays within Discord's limit and counts the rest", () => {
    const { description } = embed(
      Array.from({ length: 100 }, (_, index) =>
        publicGame({ id: `gp-${index}`, title: `Game ${index}` }),
      ),
    );

    const shown = [...description.matchAll(/^\[Game/gm)].length;
    expect(description.length).toBeLessThanOrEqual(4096);
    expect(description).toContain(`And ${100 - shown} more on the full list.`);
    expect(description).toContain("GamerPower");
  });
});
