const CHROME_URL =
  "https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk";
const FIREFOX_URL = "https://addons.mozilla.org/firefox/addon/free-game-claime-steam-epic/";
const MAX_TITLE = 256;

// GamerPower's terms ask for a link to its site
export const GAMERPOWER_LINE = "Found through [GamerPower](https://www.gamerpower.com)";

/** @param {{ id: string }} game */
export const isFromGamerPower = (game) => game.id.startsWith("gp-");

/** @param {string} source Where the click came from, for the store and site statistics. */
export const listLine = (source) =>
  `All free games right now: [svitspindler.com/free-games](https://svitspindler.com/free-games?utm_source=${source})`;

/** @param {string} source */
export const extensionLine = (source) =>
  `Free Game Claimer claims free games for you: [Chrome](${CHROME_URL}?utm_source=${source}) · [Firefox](${FIREFOX_URL}?utm_source=${source})`;

/** Discord reads *, _ and the like as formatting, and [text](address) as a link. @param {string} text */
export const plainText = (text) => text.replace(/[\\*_~`|[\]]/g, "\\$&");

/** @param {string} title */
function plainTitle(title) {
  const escaped = plainText(title);
  if (escaped.length <= MAX_TITLE) return escaped;
  return `${escaped.slice(0, MAX_TITLE - 1).replace(/\\+$/, "")}…`;
}

/** A bracket in an address would end the Markdown link early. @param {string} url */
export const linkUrl = (url) => url.replace(/\(/g, "%28").replace(/\)/g, "%29");

/** @param {import("./pickGames.mjs").PublicGame} game */
export function endText(game) {
  if (!game.endsAt) return "";
  if (game.isEndDateOnly) {
    const day = new Date(game.endsAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
    return ` until ${day}`;
  }
  // Discord shows this in each reader's own time zone
  return ` until <t:${Math.floor(Date.parse(game.endsAt) / 1000)}:f>`;
}

/**
 * The post for one game.
 * @param {import("./pickGames.mjs").PublicGame} game
 * @param {string | null} imageName File name of the picture uploaded with it.
 */
export function buildMessage(game, imageName) {
  const devices = game.devices ? ` (${plainText(game.devices)})` : "";
  const price = game.normalPrice ? ` (normally ${game.normalPrice})` : "";
  return {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: plainTitle(game.title),
        url: game.url,
        description: [
          `Free on ${game.store}${devices}${endText(game)}${price}`,
          "",
          `[Claim it on ${game.store}](${linkUrl(game.url)})`,
          listLine("discord"),
          "",
          extensionLine("discord"),
          ...(isFromGamerPower(game) ? [GAMERPOWER_LINE] : []),
        ].join("\n"),
        ...(imageName ? { image: { url: `attachment://${imageName}` } } : {}),
      },
    ],
  };
}
