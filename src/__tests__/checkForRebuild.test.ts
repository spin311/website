import { describe, expect, it, vi } from "vitest";

import { checkForRebuild } from "../../scripts/free-games/checkForRebuild.mjs";
import { parseEpic } from "../../scripts/free-games/epic.mjs";
import epicFeed from "./fixtures/free-games/epic.json";

const HOUR_MS = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-18T09:00:00Z");

const freeNow = parseEpic(epicFeed, NOW).filter(
  ({ startsAt }) => Date.parse(startsAt ?? "") <= NOW,
);

function setUp({ hoursOld = 1, games = freeNow } = {}) {
  const requestBuild = vi.fn(() => Promise.resolve());
  const readFeed = vi.fn((): Promise<unknown> => Promise.resolve(epicFeed));
  const readPublished = () =>
    Promise.resolve({
      updatedAt: new Date(NOW - hoursOld * HOUR_MS).toISOString(),
      games,
    });
  return { readFeed, readPublished, requestBuild, now: NOW };
}

describe("checkForRebuild", () => {
  it("asks for no build when the list is current", async () => {
    const options = setUp();
    expect(freeNow.length).toBeGreaterThan(0);
    await expect(checkForRebuild(options)).resolves.toBe(false);
    expect(options.requestBuild).not.toHaveBeenCalled();
  });

  it("asks for one build when Epic has a new free game", async () => {
    const options = setUp({ games: [] });
    await expect(checkForRebuild(options)).resolves.toBe(true);
    expect(options.requestBuild).toHaveBeenCalledTimes(1);
  });

  it("asks for one build when the list is over 10 hours old", async () => {
    const options = setUp({ hoursOld: 11 });
    await expect(checkForRebuild(options)).resolves.toBe(true);
    expect(options.requestBuild).toHaveBeenCalledTimes(1);
  });

  it("fails and asks for no build when Epic can't be read", async () => {
    const options = setUp({ games: [] });
    options.readFeed.mockRejectedValue(new Error("HTTP 403"));
    await expect(checkForRebuild(options)).rejects.toThrow("HTTP 403");
    expect(options.requestBuild).not.toHaveBeenCalled();
  });
});
