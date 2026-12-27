import sharp from "sharp";

// Netlify's free plan caps the site's monthly bandwidth, and the stores' pictures are large
// JPEGs. The cards show them at 460x215, so they are cropped to that and saved as WebP.
const WIDTH = 460;
const HEIGHT = 215;
const QUALITY = 75;

/**
 * The picture as a 460x215 WebP, or null when the bytes can't be read as a picture.
 * @param {{ bytes: Uint8Array, extension: string }} image
 * @returns {Promise<{ bytes: Uint8Array, extension: string } | null>}
 */
export async function compressImage(image) {
  try {
    const buffer = await sharp(image.bytes)
      .resize(WIDTH, HEIGHT, { fit: "cover", withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer();
    return { bytes: new Uint8Array(buffer), extension: "webp" };
  } catch {
    return null;
  }
}
