// The weekly free games email, made from the published /free-games.json.
// netlify/functions/weekly-free-games-email.mjs sends it.
import { SITE_URL } from "./feeds.mjs";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
// Read hours after it is sent, so a game about to end isn't worth listing
const MIN_TIME_LEFT_MS = 6 * HOUR_MS;
const MOST_GAMES = 12;
const PAGE_URL = `${SITE_URL}/free-games`;
const EXTENSION_URL = `${SITE_URL}/free-game-claimer`;
// Resend replaces this with each reader's own link
const UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

/** @typedef {ReturnType<typeof import("./feeds.mjs").toPublicJson>} PublishedList */
/** @typedef {PublishedList["games"][number]} PublishedGame */

const timeOf = (value) => Date.parse(value ?? "");
const startOf = (game) => timeOf(game.startsAt ?? game.addedAt);

/** One email a week: the name stops a second one. @param {number} now */
export const emailName = (now) => `free-games-${new Date(now).toISOString().slice(0, 10)}`;

/** True once the list holds an Epic game that became free today. @param {PublishedList} list @param {number} now */
export function hasTodaysEpicGame(list, now) {
  const today = new Date(now).toISOString().slice(0, 10);
  return list.games.some(
    (game) =>
      game.type === "store" &&
      game.store === "Epic Games" &&
      startOf(game) <= now &&
      new Date(startOf(game)).toISOString().slice(0, 10) === today,
  );
}

/**
 * Store games new this week, then those that end before the next email.
 * @param {PublishedList} list @param {number} now
 */
export function pickGames(list, now) {
  const free = list.games.filter(
    (game) =>
      game.type === "store" &&
      game.isMature !== true &&
      !(timeOf(game.startsAt) > now) &&
      !(timeOf(game.endsAt) < now + MIN_TIME_LEFT_MS),
  );
  const isNew = (game) => startOf(game) > now - 7 * DAY_MS;
  const fresh = free.filter(isNew).slice(0, MOST_GAMES);
  const ending = free
    .filter((game) => !isNew(game) && timeOf(game.endsAt) <= now + 7 * DAY_MS)
    .slice(0, MOST_GAMES - fresh.length);
  const next = list.games.find((game) => game.store === "Epic Games" && game.isMature !== true && timeOf(game.startsAt) > now) ?? null;
  return { fresh, ending, next };
}

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => ESCAPES[character]);
// Braces would be read as one of Resend's placeholders
const plain = (text) => text.replace(/[{}\p{Cc}]/gu, "").trim();

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

function moment(iso, isDateOnly) {
  const date = new Date(iso);
  const day = dayFormat.format(date).replace(",", "");
  return isDateOnly ? day : `${day}, ${timeFormat.format(date)} UTC`;
}

/** @param {PublishedGame} game */
function facts(game) {
  return [
    plain(game.store),
    game.devices ? plain(game.devices) : null,
    game.normalPrice ? `normally ${plain(game.normalPrice)}` : null,
    game.endsAt ? `free until ${moment(game.endsAt, game.isEndDateOnly)}` : "no end date given",
  ]
    .filter(Boolean)
    .join(", ");
}

function subjectFor(games) {
  const titles = games.slice(0, 2).map((game) => plain(game.title));
  const more = games.length - titles.length;
  return `Free this week: ${titles.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}

const NOTES = [
  "Before you confirm an order, check that its total is 0. A store can change a price after this email was sent.",
  "You get this email every Thursday because you signed up for it on svitspindler.com.",
  "Svit Spindler, maker of Free Game Claimer, Ljubljana, Slovenia. You can reply to this email.",
];

/**
 * The email, or null in a week without a game to list.
 * @param {PublishedList} list @param {number} now
 */
export function weeklyEmail(list, now) {
  const { fresh, ending, next } = pickGames(list, now);
  const games = [...fresh, ...ending];
  if (games.length === 0) return null;

  const sections = [
    { title: "New this week", games: fresh },
    { title: "Ending before next Thursday", games: ending },
  ].filter((section) => section.games.length > 0);
  const nextLine = next ? `Next on Epic Games: ${plain(next.title)}, from ${moment(next.startsAt, false)}.` : "";

  const text = [
    ...sections.flatMap(({ title, games: listed }) => [
      title,
      "",
      ...listed.flatMap((game) => [plain(game.title), facts(game), game.url, ""]),
    ]),
    ...(nextLine ? [nextLine, ""] : []),
    `The whole list, updated every day: ${PAGE_URL}`,
    `Free Game Claimer, my free browser extension, claims the free games on Epic Games, Steam, GOG, IndieGala and Prime Gaming for you: ${EXTENSION_URL}`,
    "",
    ...NOTES,
    `Unsubscribe: ${UNSUBSCRIBE}`,
  ].join("\n");

  const small = "margin:0 0 8px;font-size:13px;line-height:1.5;color:#595959";
  const html = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>',
    '<body style="margin:0;padding:24px 16px;background:#ffffff;color:#1a1a1a;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:560px;margin:0 auto">',
    ...sections.map(({ title, games: listed }) =>
      [
        `<h2 style="margin:0 0 12px;font-size:18px">${title}</h2>`,
        ...listed.map(
          (game) =>
            `<p style="margin:0 0 16px;line-height:1.5"><a href="${escapeHtml(game.url)}" style="color:#6a35b1;font-size:16px;font-weight:bold">${escapeHtml(plain(game.title))}</a><br><span style="font-size:14px;color:#404040">${escapeHtml(facts(game))}</span></p>`,
        ),
      ].join(""),
    ),
    nextLine ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.5">${escapeHtml(nextLine)}</p>` : "",
    `<p style="margin:0 0 24px;font-size:14px;line-height:1.5"><a href="${PAGE_URL}" style="color:#6a35b1">The whole list</a> is updated every day. <a href="${EXTENSION_URL}" style="color:#6a35b1">Free Game Claimer</a>, my free browser extension, claims the free games on Epic Games, Steam, GOG, IndieGala and Prime Gaming for you.</p>`,
    ...NOTES.map((note) => `<p style="${small}">${escapeHtml(note)}</p>`),
    `<p style="${small}"><a href="${UNSUBSCRIBE}" style="color:#595959">Unsubscribe</a></p>`,
    "</div></body></html>",
  ].join("");

  return { subject: subjectFor(games), html, text };
}
