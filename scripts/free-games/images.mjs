// The page serves every picture from svitspindler.com: the privacy policy promises that images
// come from the site itself, so visitors' browsers never load them from the stores.
const ALLOWED_HOSTS = [
  "gamerpower.com",
  "epicgames.com",
  "steamstatic.com",
  "gog-statics.com",
  "gog.com",
  // For the games kept from the published list (published.mjs)
  "svitspindler.com",
];
const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 500_000;
const MAX_REDIRECTS = 3;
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
  try {
    let current = url;
    // Redirects are followed by hand so that every hop is checked against the host list.
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!isAllowedImageHost(current)) return null;
      const response = await fetchImpl(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const location = response.headers.get("location");
      if (response.status < 300 || response.status >= 400) return await readImage(response);
      if (!location) return null;
      current = new URL(location, current).href;
    }
    return null;
  } catch {
    return null;
  }
}

/** @param {Response} response */
async function readImage(response) {
  const type = (response.headers.get("content-type") ?? "").split(";")[0].trim();
  const extension = EXTENSIONS[type];
  const declaredBytes = Number(response.headers.get("content-length") ?? 0);
  if (!response.ok || !extension || declaredBytes > MAX_BYTES) return null;
  const bytes = new Uint8Array(await response.arrayBuffer());
  return bytes.length > 0 && bytes.length <= MAX_BYTES ? { bytes, extension } : null;
}
