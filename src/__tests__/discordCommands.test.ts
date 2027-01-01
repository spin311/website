import { describe, expect, it, vi } from "vitest";

import { COMMANDS, registerCommands } from "../../scripts/discord/commands.mjs";

describe("registering the commands", () => {
  it("does it once, and again for another app", async () => {
    const entries = new Map<string, string>();
    const store = {
      get: (key: string) => Promise.resolve(entries.get(key) ?? null),
      put: (key: string, value: string) => {
        entries.set(key, value);
        return Promise.resolve();
      },
    };
    const call = vi.fn(() => Promise.resolve(null));

    await registerCommands({ call, store, appId: "9" });
    await registerCommands({ call, store, appId: "9" });
    await registerCommands({ call, store, appId: "10" });

    expect(call.mock.calls).toEqual([
      ["PUT", "/applications/9/commands", COMMANDS],
      ["PUT", "/applications/10/commands", COMMANDS],
    ]);
  });

  it("tries again after Discord refused", async () => {
    const store = {
      get: () => Promise.resolve(null),
      put: vi.fn(() => Promise.resolve()),
    };
    const call = vi.fn(() => Promise.reject(new Error("down")));

    await expect(registerCommands({ call, store, appId: "9" })).rejects.toThrow(
      "down",
    );

    expect(store.put).not.toHaveBeenCalled();
  });

  it("stays within Discord's rules for names and descriptions", () => {
    for (const { name, description } of COMMANDS) {
      expect(name).toMatch(/^[a-z-]{1,32}$/);
      expect(description.length).toBeLessThanOrEqual(100);
    }
  });

  it("asks for a channel, or offers the stores", () => {
    const [list, follow, stop] = COMMANDS.map(({ options }) => options[0]);

    for (const option of [follow, stop]) {
      expect(option).toMatchObject({
        type: 7,
        name: "channel",
        required: true,
        channel_types: [0],
      });
    }
    expect(list).toMatchObject({ type: 3, name: "store" });
    expect(list).not.toHaveProperty("required");
  });

  it("keeps following and stopping for people who manage webhooks", () => {
    const limited = COMMANDS.filter((c) => "default_member_permissions" in c);

    expect(limited.map((command) => command.name)).toEqual([
      "free-games-follow",
      "free-games-stop",
    ]);
  });
});
