const MAX_AGE_MS = 8 * 60 * 60 * 1000;

/**
 * True when Epic has a free game the published list lacks, or the list is old.
 * @param {any} published The live /free-games.json.
 * @param {string[]} epicIds Ids of the games free on Epic now.
 * @param {number} now
 */
export function needsRebuild(published, epicIds, now) {
  const age = now - Date.parse(published?.updatedAt);
  if (Number.isNaN(age) || age > MAX_AGE_MS || !Array.isArray(published.games)) return true;
  const ids = published.games.map((game) => game?.id);
  return epicIds.some((id) => !ids.includes(id));
}
