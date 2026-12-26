// GOG's giveaway, read from the JSON its homepage embeds (as Free Game Claimer does). The game is
// claimed from the banner on the homepage, so the link goes there: the product page has a price.
import { httpsUrl, isoOrNull, slugId } from "./model.mjs";

export const GOG_HOMEPAGE_URL = "https://www.gog.com/en/";
const BANNER_URL = `${GOG_HOMEPAGE_URL}#giveaway`;
const PRODUCT_URL = `${GOG_HOMEPAGE_URL}game/`;
// GOG's originals can be over 1 MB, more than images.mjs downloads; its image CDN has this size too.
const ORIGINAL_IMAGE = /\/([0-9a-f]+)\.(?:png|jpe?g|webp)$/;
const SMALL_IMAGE = "/$1_product_tile_extended_432x243.jpg";
const STORE_STATE = /<script id="gogcom-store-state" type="application\/json">([\s\S]*?)<\/script>/;

/** @param {unknown} value @returns {Record<string, any> | null} */
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

/** @param {string} key */
const keyPath = (key) => key.split("?")[0];

/** @param {unknown} value */
const smallImage = (value) => httpsUrl(value)?.replace(ORIGINAL_IMAGE, SMALL_IMAGE) ?? null;

/** @param {string} slug */
function titleFromSlug(slug) {
  return slug
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * The running giveaway, or none. Throws when the page has changed, so a missed giveaway isn't
 * read as "no giveaway".
 * @param {string} html
 * @param {number} now
 * @returns {import("./model.mjs").FreeGameCandidate[]}
 */
export function parseGog(html, now) {
  const match = STORE_STATE.exec(html);
  if (!match) throw new Error("GOG's homepage has no store data");
  const state = asRecord(JSON.parse(match[1]));
  if (!state) throw new Error("GOG's homepage store data isn't an object");

  const pageKey = Object.keys(state).find((key) => /\/v1\/pages\/[^/]+$/.test(keyPath(key)));
  const sections = pageKey ? asRecord(state[pageKey])?.body?.sections : null;
  if (!Array.isArray(sections)) throw new Error("GOG's homepage lists no page sections");

  const sectionId = sections.find((section) => section?.sectionType === "GIVEAWAY_SECTION")?.sectionId;
  if (typeof sectionId !== "string") return [];
  const sectionKey = Object.keys(state).find((key) => keyPath(key).endsWith(`/sections/${sectionId}`));
  const properties = sectionKey ? asRecord(asRecord(state[sectionKey])?.body?.properties) : null;
  if (!properties) throw new Error("GOG's homepage lists a giveaway without its data");

  const product = asRecord(properties.product);
  if (!product) return [];
  const endsAt = isoOrNull(properties.endDate);
  if (endsAt && Date.parse(endsAt) <= now) return [];
  const slug = typeof product.slug === "string" ? product.slug : "";
  const title = (typeof product.title === "string" && product.title.trim()) || titleFromSlug(slug);
  const id = slugId("gog", slug || title);
  if (!title || !id) return [];

  return [
    {
      id,
      title,
      store: "GOG",
      isStoreLink: true,
      url: BANNER_URL,
      ...(slug ? { pageUrl: `${PRODUCT_URL}${encodeURIComponent(slug)}` } : {}),
      imageUrl: smallImage(product.coverHorizontal) ?? smallImage(product.image),
      worth: null,
      platforms: null,
      startsAt: null,
      endsAt,
      isEndDateOnly: false,
      addedAt: null,
    },
  ];
}
