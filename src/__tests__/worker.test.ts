import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

import worker from "../../worker/index.mjs";

const crons = (/"crons": (\[.*?\])/.exec(
  readFileSync("wrangler.jsonc", "utf8"),
) ?? [])[1];
const [REBUILD_CRON, EMAIL_CRON] = JSON.parse(crons) as string[];

describe("the Worker's schedules", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("makes the weekly email on its own schedule", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await worker.scheduled({ cron: EMAIL_CRON }, {});

    expect(log).toHaveBeenCalledWith(
      "weekly email: off, its environment variables aren't set",
    );
  });

  it("reads the list from its own files and leaves a draft", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.useFakeTimers({ now: Date.parse("2027-01-07T20:20:00Z") });
    const sent: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        sent.push(JSON.parse(init.body as string) as Record<string, unknown>);
      }
      return Promise.resolve(Response.json({ data: [] }));
    });
    const list = {
      updatedAt: "2027-01-07T16:10:00Z",
      games: [
        {
          title: "A game",
          type: "store",
          store: "Epic Games",
          url: "https://store.example/a-game",
          startsAt: "2027-01-07T16:00:00Z",
          endsAt: "2027-01-14T16:00:00Z",
        },
      ],
    };

    await worker.scheduled(
      { cron: EMAIL_CRON },
      {
        ASSETS: { fetch: () => Promise.resolve(Response.json(list)) },
        NEWSLETTER_RESEND_KEY: "test-key",
        NEWSLETTER_SEGMENT_ID: "seg",
        NEWSLETTER_FROM: "Free games <games@news.example>",
      },
    );
    vi.useRealTimers();

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ segment_id: "seg", send: false });
  });

  it("keeps the hourly free games check on the other one", async () => {
    await expect(worker.scheduled({ cron: REBUILD_CRON }, {})).rejects.toThrow(
      "DEPLOY_HOOK_URL",
    );
  });
});
