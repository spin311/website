// The list for programs: /free-games.json and /free-games.xml (RSS), written next to the page.
import { TAGS } from "./tags.mjs";

export const SITE_URL = "https://svitspindler.com";
export const JSON_PATH = "/free-games.json";
export const RSS_PATH = "/free-games.xml";
const PAGE_URL = `${SITE_URL}/free-games`;

/** @param {import("./model.mjs").FreeGame} game */
function publicGame(game) {
  return {
    id: game.id,
    title: game.title,
    store: game.store,
    url: game.url,
    ...(game.pageUrl ? { pageUrl: game.pageUrl } : {}),
    image: game.image ? `${SITE_URL}${game.image}` : null,
    normalPrice: game.worth,
    devices: game.platforms,
    addedAt: game.addedAt,
    startsAt: game.startsAt,
    endsAt: game.endsAt,
    isEndDateOnly: game.isEndDateOnly,
    tags: (game.details?.tags ?? []).map((key) => TAGS.find((tag) => tag.key === key)?.name),
    usesGenerativeAi: game.details?.usesAi ?? null,
    isMature: game.details?.isMature ?? null,
    steamPositivePercent: game.details?.positivePercent ?? null,
  };
}

/** @param {import("./model.mjs").FreeGamesData} data */
export function toPublicJson(data) {
  return {
    page: PAGE_URL,
    updatedAt: data.updatedAt,
    failedSources: data.failedSources,
    games: data.games.map((game) => ({ ...publicGame(game), type: game.isStoreLink ? "store" : "giveaway" })),
    extras: data.extras.map((dlc) => ({ ...publicGame(dlc), type: dlc.kind, baseGame: dlc.baseGame ?? null })),
    recentlyEnded: data.past,
  };
}

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
// Control characters make a whole XML file unreadable, even escaped
const escapeXml = (text) =>
  text.replace(/[^\P{Cc}\t\n\r]/gu, "").replace(/[&<>"']/g, (character) => ESCAPES[character]);

/** @param {import("./model.mjs").FreeGame} game */
function rssItem(game) {
  const added = game.addedAt ?? game.startsAt;
  const facts = [
    game.isStoreLink ? `Free on ${game.store}` : `Key giveaway for ${game.store}`,
    game.worth ? `normally ${game.worth}` : null,
    game.endsAt ? `until ${game.endsAt.slice(0, 10)}` : null,
  ].filter(Boolean);
  return [
    "<item>",
    `<title>${escapeXml(`${game.title} (${game.store})`)}</title>`,
    `<link>${escapeXml(game.url)}</link>`,
    `<guid isPermaLink="false">${escapeXml(game.id)}</guid>`,
    added ? `<pubDate>${new Date(added).toUTCString()}</pubDate>` : "",
    `<description>${escapeXml(facts.join(", "))}</description>`,
    "</item>",
  ].join("");
}

/** @param {import("./model.mjs").FreeGamesData} data */
export function toRss(data) {
  const updated = Date.parse(data.updatedAt);
  const added = (game) => Date.parse(game.addedAt ?? game.startsAt ?? "") || 0;
  const items = data.games
    .filter((game) => !game.startsAt || Date.parse(game.startsAt) <= updated)
    .sort((a, b) => added(b) - added(a))
    .map(rssItem);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Free games right now</title>
<link>${PAGE_URL}</link>
<atom:link href="${SITE_URL}${RSS_PATH}" rel="self" type="application/rss+xml"/>
<description>PC and mobile games you can keep for free, from Epic Games, Steam, GOG, itch.io and other stores.</description>
<language>en</language>
<lastBuildDate>${new Date(updated).toUTCString()}</lastBuildDate>
${items.join("\n")}
</channel></rss>
`;
}
