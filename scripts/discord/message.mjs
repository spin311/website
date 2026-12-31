const SOURCE = "utm_source=discord";
const LIST_LINK = `[svitspindler.com/free-games](https://svitspindler.com/free-games?${SOURCE})`;
const CHROME_URL = `https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk?${SOURCE}`;
const FIREFOX_URL = `https://addons.mozilla.org/firefox/addon/free-game-claime-steam-epic/?${SOURCE}`;
const MAX_TITLE = 256;

/** Discord reads *, _ and the like as formatting, and [text](address) as a link. @param {string} text */
const plainText = (text) => text.replace(/[\\*_~`|[\]]/g, "\\$&");

/** @param {string} title */
function plainTitle(title) {
  const escaped = plainText(title);
  if (escaped.length <= MAX_TITLE) return escaped;
  return `${escaped.slice(0, MAX_TITLE - 1).replace(/\\+$/, "")}…`;
}

/** A bracket in an address would end the Markdown link early. @param {string} url */
const linkUrl = (url) => url.replace(/\(/g, "%28").replace(/\)/g, "%29");

/** @param {import("./pickGames.mjs").PublicGame} game */
function endText(game) {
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
  const isFromGamerPower = game.id.startsWith("gp-");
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
          `All free games right now: ${LIST_LINK}`,
          "",
          `Free Game Claimer claims free games for you: [Chrome](${CHROME_URL}) · [Firefox](${FIREFOX_URL})`,
          // GamerPower's terms ask for a link to its site
          ...(isFromGamerPower ? ["Found through [GamerPower](https://www.gamerpower.com)"] : []),
        ].join("\n"),
        ...(imageName ? { image: { url: `attachment://${imageName}` } } : {}),
      },
    ],
  };
}
