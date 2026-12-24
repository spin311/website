const HOUR_MS = 60 * 60 * 1000;
const MAX_AGE_MS = 10 * HOUR_MS;
// A list this old means builds are failing: ask less often, since each try uses build time.
const FAILING_AGE_MS = 24 * HOUR_MS;
const FAILING_EVERY_HOURS = 6;

/**
 * True when Epic has a free game that wasn't free yet at the last build, or the list is old.
 * @param {any} published The live /free-games.json.
 * @param {string[]} epicIds Ids of the games free on Epic now.
 * @param {number} now
 */
export function needsRebuild(published, epicIds, now) {
  const updatedAt = Date.parse(published?.updatedAt);
  const age = now - updatedAt;
  if (Number.isNaN(age) || age > FAILING_AGE_MS || !Array.isArray(published.games)) {
    return new Date(now).getUTCHours() % FAILING_EVERY_HOURS === 0;
  }
  if (age > MAX_AGE_MS) return true;
  // A game listed as upcoming needs a build when it starts: the feeds and the share image change.
  const freeAtUpdate = published.games
    .filter((game) => !game?.startsAt || Date.parse(game.startsAt) <= updatedAt)
    .map((game) => game?.id);
  return epicIds.some((id) => !freeAtUpdate.includes(id));
}
