// The page's share image: today's pictures on scripts/og/free-games-base.png, which holds the
// heading. The heading is a picture because Netlify's build machine lacks the site's fonts.
import path from "node:path";
import sharp from "sharp";

const COLUMNS = 3;
const ROWS = 2;
const TILE = { width: 352, height: 165 };
const GAP = 24;
const ORIGIN = { left: 48, top: 228 };
const QUALITY = 82;

export const SHARE_IMAGE_TILES = COLUMNS * ROWS;

/** @param {string} basePath @param {string[]} pictures Files, the most important first. */
export async function shareImage(basePath, pictures) {
  const tiles = await Promise.all(
    pictures.slice(0, SHARE_IMAGE_TILES).map(async (file, index) => ({
      input: await sharp(path.resolve(file)).resize(TILE.width, TILE.height, { fit: "cover" }).toBuffer(),
      left: ORIGIN.left + (index % COLUMNS) * (TILE.width + GAP),
      top: ORIGIN.top + Math.floor(index / COLUMNS) * (TILE.height + GAP),
    })),
  );
  return sharp(basePath).composite(tiles).flatten().jpeg({ quality: QUALITY }).toBuffer();
}
