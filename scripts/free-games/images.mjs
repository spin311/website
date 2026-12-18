// The page serves every picture from svitspindler.com: the privacy policy promises that images
// come from the site itself, so visitors' browsers never load them from the stores.
const ALLOWED_HOSTS = [
  "gamerpower.com",
  "epicgames.com",
  "steamstatic.com",
  "gog-statics.com",
  "gog.com",
];
const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 500_000;
const TIMEOUT_MS = 15_000;

/** @param {string} url */
export function isAllowedImageHost(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      ALLOWED_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
}

/**
 * The picture's bytes and file extension, or null when it isn't a small image from a known host.
 * @param {string} url
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<{ bytes: Uint8Array, extension: string } | null>}
 */
export async function downloadImage(url, fetchImpl = fetch) {
  if (!isAllowedImageHost(url)) return null;
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const type = (response.headers.get("content-type") ?? "").split(";")[0].trim();
    const extension = EXTENSIONS[type];
    if (!response.ok || !extension) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.length > 0 && bytes.length <= MAX_BYTES ? { bytes, extension } : null;
  } catch {
    return null;
  }
}
