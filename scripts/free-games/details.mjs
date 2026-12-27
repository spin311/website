// Tags, AI and mature content labels and reviews, from Steam and the game's own store page.
// Free Game Claimer's skip rules read the same Steam fields.
import { parse } from "node-html-parser";

import { isOnStore } from "./gamerpower.mjs";
import { httpsUrl, titleKey } from "./model.mjs";
import { tagsFromNames, tagsFromSteam } from "./tags.mjs";

/** @typedef {import("./model.mjs").GameDetails} GameDetails */
/** @typedef {Partial<GameDetails> & { steamAppId?: number, author?: string }} PageDetails */
/**
 * @typedef {Object} SteamApp
 * @property {string} name
 * @property {string[]} makers
 * @property {boolean} isFree
 * @property {string | null} regularPrice Without any discount, e.g. "$9.99".
 * @property {string | null} normalPrice Only while a 100% discount runs, e.g. "$6.99".
 * @property {string | null} freeUntil ISO time that discount ends.
 * @property {number | null} parentId The app id of a DLC's game.
 * @property {string | null} imageUrl
 * @property {GameDetails} details
 */

const STORES_WITH_DETAILS = ["itch.io", "IndieGala", "STOVE"];
const STEAM_APP_LINK = /^https:\/\/store\.steampowered\.com\/app\/(\d+)/;
// Nudity or sexual content, violence or gore, adult only, frequent nudity, general mature content.
const MATURE_DESCRIPTORS = [1, 2, 3, 4, 5];
const ADULT_TAGS = ["adult", "nsfw", "erotic", "hentai", "porn", "nudity", "sexualcontent", "18"];
// Steam itself gives no score for fewer.
const FEWEST_REVIEWS = 10;

/** @param {import("./model.mjs").FreeGameCandidate} game */
export function hasDetailsPage(game) {
  return STORES_WITH_DETAILS.includes(game.store) && isOnStore(game.store, game.url);
}

/** @param {string} url */
export function steamAppIdIn(url) {
  const id = STEAM_APP_LINK.exec(url)?.[1];
  return id ? Number(id) : null;
}

const texts = (nodes) => nodes.map((node) => node.text.replace(/^#/, "").replace(/,\s*$/, "").trim());
const isAdult = (names) => names.map(titleKey).some((name) => ADULT_TAGS.includes(name));

/** @returns {PageDetails} */
function itchDetails(page) {
  const rows = new Map(
    page.querySelectorAll(".game_info_panel_widget tr").map((row) => {
      const [label, value] = row.querySelectorAll("td");
      return [label?.text.trim(), value];
    }),
  );
  const names = ["Genre", "Tags"].flatMap((label) => texts(rows.get(label)?.querySelectorAll("a") ?? []));
  const steamAppId = (rows.get("Links")?.querySelectorAll("a") ?? [])
    .map((link) => steamAppIdIn(link.getAttribute("href") ?? ""))
    .find((id) => id !== null);
  const author = rows.get("Author")?.text.trim();
  const deniesAi = rows.get("Content")?.querySelector('a[href$="/tag-no-ai"]');
  const hasWarning = page.querySelector(".content_warning_widget") !== null;
  return {
    tags: tagsFromNames(names),
    usesAi: rows.has("AI Disclosure") ? true : deniesAi ? false : null,
    isMature: hasWarning || isAdult(names) ? true : null,
    ...(steamAppId ? { steamAppId } : {}),
    ...(author ? { author } : {}),
  };
}

/** @returns {PageDetails} */
function indieGalaDetails(page) {
  const block = (title) =>
    page
      .querySelectorAll(".developer-product-contents-aside-block")
      .find((node) => node.querySelector(".developer-product-contents-aside-title")?.text.trim() === title);
  const names = [
    ...texts(block("Tags")?.querySelectorAll("span") ?? []),
    ...texts(block("Categories")?.querySelectorAll("li") ?? []),
  ];
  return { tags: tagsFromNames(names), isMature: isAdult(names) ? true : null };
}

/** @returns {PageDetails} */
function stoveDetails(page) {
  return { tags: tagsFromNames(texts(page.querySelectorAll('dd a[href*="genres="]'))) };
}

/** @param {string} store @param {string} html @returns {PageDetails} */
export function pageDetails(store, html) {
  const page = parse(html);
  if (store === "itch.io") return itchDetails(page);
  return store === "IndieGala" ? indieGalaDetails(page) : stoveDetails(page);
}

/** @param {string} title */
export function steamSearchUrl(title) {
  const query = new URLSearchParams({ term: title, l: "english", cc: "us" });
  return `https://store.steampowered.com/api/storesearch/?${query}`;
}

// Accents, case, punctuation and ™ can differ between stores. Spaces count: "Bunny Hop" isn't "Bunnyhop".
const titleWords = (title) =>
  title
    .replace(/[™®©]/g, "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * The app with this title. Two games can share one, and then neither is used: another
 * game's labels are worse than none.
 * @param {string} title @param {any} answer @returns {number | null}
 */
export function steamAppIdFromSearch(title, answer) {
  const matches = (Array.isArray(answer?.items) ? answer.items : []).filter(
    (item) =>
      item?.type === "app" &&
      typeof item.name === "string" &&
      titleWords(item.name) === titleWords(title),
  );
  return matches.length === 1 && Number.isInteger(matches[0].id) ? matches[0].id : null;
}

/** @param {number[]} appIds */
export function steamItemsUrl(appIds) {
  const input = {
    ids: appIds.map((appid) => ({ appid })),
    // Steam answers nothing without a country
    context: { language: "english", country_code: "US" },
    data_request: { include_basic_info: true, include_all_purchase_options: true, include_assets: true, include_extra_details: true, include_tag_count: 20, include_reviews: true },
  };
  return `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`;
}

function currentOffer(option) {
  // Steam names an original price only while a discount runs
  const cents = Number(option?.original_price_in_cents ?? option?.final_price_in_cents);
  const regularPrice = cents > 0 ? `$${(cents / 100).toFixed(2)}` : null;
  if (option?.discount_pct !== 100) return { regularPrice, normalPrice: null, freeUntil: null };
  const ends = Number(option.free_to_keep_ends);
  return {
    regularPrice,
    normalPrice: regularPrice,
    freeUntil: ends > 0 ? new Date(ends * 1000).toISOString() : null,
  };
}

function headerImage(assets) {
  if (typeof assets?.asset_url_format !== "string" || typeof assets.header !== "string") return null;
  return httpsUrl(
    `https://shared.fastly.steamstatic.com/store_item_assets/${assets.asset_url_format.replace("${FILENAME}", assets.header)}`,
  );
}

/** @param {any} answer @returns {Map<number, SteamApp>} */
export function parseSteamItems(answer) {
  const items = answer?.response?.store_items;
  if (!Array.isArray(items)) throw new Error("Steam's GetItems answered in an unexpected shape");
  return new Map(
    items
      .filter((item) => item?.success === 1 && Number.isInteger(item.appid))
      .map((item) => {
        const notes = item.extra_details?.content_survey_ai_notes;
        const reviews = item.reviews?.summary_filtered;
        const hasScore = reviews?.review_count >= FEWEST_REVIEWS && Number.isFinite(reviews.percent_positive);
        return [
          item.appid,
          {
            name: String(item.name ?? "").trim(),
            makers: [...(item.basic_info?.developers ?? []), ...(item.basic_info?.publishers ?? [])].map((maker) =>
              String(maker?.name ?? ""),
            ),
            isFree: item.is_free === true,
            ...currentOffer(item.best_purchase_option),
            parentId: Number.isInteger(item.related_items?.parent_appid) ? item.related_items.parent_appid : null,
            imageUrl: headerImage(item.assets),
            details: {
              tags: tagsFromSteam(Array.isArray(item.tagids) ? item.tagids : []),
              // Older games may never have been asked, so no note isn't a "no"
              usesAi: typeof notes === "string" && notes.trim() ? true : null,
              isMature: (item.content_descriptorids ?? []).some((id) => MATURE_DESCRIPTORS.includes(id)),
              positivePercent: hasScore ? reviews.percent_positive : null,
            },
          },
        ];
      }),
  );
}

/**
 * Whether the Steam app is this game. An itch.io page can link to the maker's other game, and
 * anyone can publish there under a title Steam has too, so without a link the maker must match.
 * @param {{ title: string, store: string }} game @param {PageDetails | undefined} page
 * @param {SteamApp} app
 */
export function isSameGame(game, page, app) {
  if (titleKey(app.name) !== titleKey(game.title)) return false;
  if (game.store !== "itch.io" || page?.steamAppId) return true;
  const author = titleKey(page?.author ?? "");
  return author !== "" && app.makers.some((maker) => titleKey(maker) === author);
}

// On 27 Dec 2026 IndieGala sold a game for $3.99 that costs $29.99 on Steam.
const STORES_CHEAPER_THAN_STEAM = ["IndieGala", "itch.io"];

/**
 * The game's known price, else Steam's: CheapShark, which has the other stores' prices, refuses
 * Cloudflare's build servers (HTTP 403 on 27 Dec 2026).
 * @param {{ worth: string | null, isStoreLink: boolean, store: string }} game
 * @param {SteamApp | undefined} app
 * @returns {string | null}
 */
export function worthOrSteamPrice(game, app) {
  const hasSteamPrice = game.isStoreLink && !STORES_CHEAPER_THAN_STEAM.includes(game.store);
  return game.worth ?? (hasSteamPrice ? (app?.regularPrice ?? null) : null);
}

const eitherSays = (a, b) => (a || b ? true : (a ?? b ?? null));

/**
 * The store's own page and Steam together. Steam's tags win: thousands of players vote on them.
 * @param {PageDetails | undefined} page @param {GameDetails | undefined} steam
 * @returns {GameDetails | undefined}
 */
export function combineDetails(page, steam) {
  if (!page && !steam) return undefined;
  return {
    tags: steam?.tags.length ? steam.tags : (page?.tags ?? []),
    usesAi: eitherSays(page?.usesAi, steam?.usesAi),
    isMature: eitherSays(page?.isMature, steam?.isMature),
    positivePercent: steam?.positivePercent ?? null,
  };
}

/**
 * For a build that couldn't read everything: what it did read, filled up from the published
 * list. A label stays, or a failed lookup would show the game to people who hide those.
 * @param {GameDetails | undefined} read @param {GameDetails | undefined} published
 * @returns {GameDetails | undefined}
 */
export function fillFromPublished(read, published) {
  if (!read || !published) return read ?? published;
  return {
    tags: read.tags.length ? read.tags : published.tags,
    usesAi: eitherSays(read.usesAi, published.usesAi),
    isMature: eitherSays(read.isMature, published.isMature),
    positivePercent: read.positivePercent ?? published.positivePercent,
  };
}

/**
 * The details in the published list.
 * @param {any} game An entry of /free-games.json.
 * @returns {GameDetails | undefined}
 */
export function publishedDetails(game) {
  if (!Array.isArray(game?.tags)) return undefined;
  return {
    tags: tagsFromNames(game.tags),
    usesAi: game.usesGenerativeAi ?? null,
    isMature: game.isMature ?? null,
    positivePercent: game.steamPositivePercent ?? null,
  };
}
