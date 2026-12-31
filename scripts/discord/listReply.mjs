import { endText, extensionLine, GAMERPOWER_LINE, isFromGamerPower, linkUrl, listLine, plainText } from "./message.mjs";
import { freeNow, STORES } from "./pickGames.mjs";

const SOURCE = "discord-bot";
// Discord's limit for an embed's text is 4096
const MAX_LINES_LENGTH = 3400;

/** Epic Games, Steam and GOG first, then the rest. @param {{ store: string }} game */
const storeRank = (game) => (STORES.includes(game.store) ? STORES.indexOf(game.store) : STORES.length);

/** @param {import("./pickGames.mjs").PublicGame} game */
function gameLine(game) {
  const price = game.normalPrice ? `, normally ${game.normalPrice}` : "";
  const devices = game.devices ? ` (${plainText(game.devices)})` : "";
  return `[${plainText(game.title)}](${linkUrl(game.url)}) on ${game.store}${devices}${endText(game)}${price}`;
}

/**
 * The answer to /free-games.
 * @param {any} list /free-games.json
 * @param {string | null} store
 * @param {number} now
 */
export function listReply(list, store, now) {
  const endsAt = (game) => Date.parse(game.endsAt ?? "") || Infinity;
  const games = freeNow(list, now)
    .filter((game) => !store || game.store === store)
    .toSorted((a, b) => storeRank(a) - storeRank(b) || compare(endsAt(a), endsAt(b)));

  const shown = [];
  let length = 0;
  for (const game of games) {
    const line = gameLine(game);
    length += line.length + 1;
    if (length > MAX_LINES_LENGTH) break;
    shown.push({ game, line });
  }
  const left = games.length - shown.length;
  const nothing = store ? `Nothing is free on ${store} right now.` : "Nothing is free right now.";
  return {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: store ? `Free on ${store} right now` : "Free games right now",
        description: [
          ...(shown.length ? shown.map(({ line }) => line) : [nothing]),
          ...(left ? [`And ${left} more on the full list.`] : []),
          "",
          listLine(SOURCE),
          extensionLine(SOURCE),
          ...(shown.some(({ game }) => isFromGamerPower(game)) ? [GAMERPOWER_LINE] : []),
        ].join("\n"),
      },
    ],
  };
}

/** Subtraction would give NaN for two games without an end. */
const compare = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
