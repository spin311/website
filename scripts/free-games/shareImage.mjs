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

/** @param {string} basePath @param {string[]} pictures Files, the most important first. */
export async function shareImage(basePath, pictures) {
  const resized = await Promise.all(
    pictures.map((file) =>
      sharp(path.resolve(file))
        .resize(TILE.width, TILE.height, { fit: "cover" })
        .toBuffer()
        // An unreadable picture leaves its place to the next one
        .catch(() => null),
    ),
  );
  const tiles = resized
    .filter((input) => input !== null)
    .slice(0, COLUMNS * ROWS)
    .map((input, index) => ({
      input,
      left: ORIGIN.left + (index % COLUMNS) * (TILE.width + GAP),
      top: ORIGIN.top + Math.floor(index / COLUMNS) * (TILE.height + GAP),
    }));
  return sharp(basePath).composite(tiles).flatten().jpeg({ quality: QUALITY }).toBuffer();
}
