// Epic's public free-games feed: the one the store's free games page and Free Game Claimer read.
import { httpsUrl, isoOrNull, priceOrNull, slugId } from "./model.mjs";

export const EPIC_FEED_URL =
  "https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=en-US";
const PRODUCT_URL = "https://store.epicgames.com/en-US/p/";
const FREE_GAMES_URL = "https://store.epicgames.com/en-US/free-games";
// Epic's image CDN scales on request; the originals are 2560x1440 and about 500 KB.
const IMAGE_SIZE = "?resize=1&w=460&quality=medium";
const IMAGE_TYPES = ["OfferImageWide", "DieselStoreFrontWide", "VaultClosed", "Thumbnail"];
// A hidden mystery game's productSlug is the string "[]".
const SLUG = /^[a-z0-9][a-z0-9-]*$/i;

/** @param {any} game */
function pageSlug(game) {
  const mappings = [
    ...(game.catalogNs?.mappings ?? []),
    ...(game.offerMappings ?? []),
  ];
  const slugs = [...mappings.map((mapping) => mapping?.pageSlug), game.productSlug]
    .filter((slug) => typeof slug === "string")
    // productSlug can carry a "/home" path that 404s as a product page.
    .map((slug) => slug.replace(/^\/+|\/+$/g, "").split("/")[0]);
  return slugs.find((slug) => SLUG.test(slug) && slug !== "home") ?? "";
}

/** @param {any} groups */
function freeOffers(groups) {
  if (!Array.isArray(groups)) return [];
  // discountPercentage is the share of the price left to pay: 0 means free.
  return groups
    .flatMap((group) => group?.promotionalOffers ?? [])
    .filter((offer) => offer?.discountSetting?.discountPercentage === 0);
}

/** @param {any} game */
function imageUrl(game) {
  const images = Array.isArray(game.keyImages) ? game.keyImages : [];
  for (const type of IMAGE_TYPES) {
    const url = httpsUrl(images.find((image) => image?.type === type)?.url);
    if (url) return `${url.split("?")[0]}${IMAGE_SIZE}`;
  }
  return null;
}

/** "Mystery Game 3 - Holiday Sale 2026" reads as "Mystery Game 3". */
function displayTitle(title, slug) {
  return !slug && /^mystery game/i.test(title) ? title.split(" - ")[0].trim() : title.trim();
}

/**
 * @param {any} game
 * @param {any} offer
 * @returns {import("./model.mjs").FreeGameCandidate | null}
 */
function toCandidate(game, offer) {
  const startsAt = isoOrNull(offer.startDate);
  const endsAt = isoOrNull(offer.endDate);
  const rawTitle = typeof game.title === "string" ? game.title : "";
  if (!startsAt || !endsAt || !rawTitle.trim()) return null;
  const slug = pageSlug(game);
  const title = displayTitle(rawTitle, slug);
  return {
    id: slugId("epic", slug || title),
    title,
    store: "Epic Games",
    isStoreLink: true,
    url: slug ? `${PRODUCT_URL}${slug}` : FREE_GAMES_URL,
    imageUrl: imageUrl(game),
    worth: priceOrNull(game.price?.totalPrice?.fmtPrice?.originalPrice),
    platforms: null,
    startsAt,
    endsAt,
    isEndDateOnly: false,
    addedAt: startsAt,
  };
}

/**
 * Epic's free games now and next, without ones that have ended.
 * @param {unknown} feed
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function parseEpic(feed, now) {
  /** @type {any} */
  const data = feed;
  const elements = data?.data?.Catalog?.searchStore?.elements;
  if (!Array.isArray(elements)) throw new Error("Epic's feed has no list of games");
  /** @type {import("./model.mjs").FreeGameCandidate[]} */
  const games = [];
  for (const game of elements) {
    if (!game || typeof game !== "object") continue;
    const promotions = game.promotions ?? {};
    const offers = [
      ...freeOffers(promotions.promotionalOffers),
      ...freeOffers(promotions.upcomingPromotionalOffers),
    ];
    for (const offer of offers) {
      const candidate = toCandidate(game, offer);
      if (!candidate?.id || Date.parse(candidate.endsAt ?? "") <= now) continue;
      if (!games.some((known) => known.id === candidate.id)) games.push(candidate);
    }
  }
  return games;
}
