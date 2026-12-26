// The routing rules and headers written into build/. Both hosts read a file named _redirects but
// understand different rules, so each build gets only its own host's files.
const APP_RELEASE = "https://github.com/spin311/website/releases/download/android-apps";

// Netlify's copies of these are in netlify.toml.
const CLOUDFLARE_REDIRECTS = `/assets/files/Gobar.apk ${APP_RELEASE}/Gobar.apk 301
/assets/files/KeSi.apk ${APP_RELEASE}/KeSi.apk 301
`;

const CLOUDFLARE_HEADERS = `/*
  Strict-Transport-Security: max-age=31536000
/static/*
  Cache-Control: public, max-age=31536000, immutable
/free-games.json
  Access-Control-Allow-Origin: *
/free-games.xml
  Content-Type: application/rss+xml; charset=UTF-8
  Access-Control-Allow-Origin: *
`;

/**
 * @param {boolean} isNetlify
 * @param {string[]} localizedPaths
 * @returns {Record<string, string>} File name to content.
 */
export function hostFiles(isNetlify, localizedPaths) {
  if (!isNetlify) return { _redirects: CLOUDFLARE_REDIRECTS, _headers: CLOUDFLARE_HEADERS };
  // Netlify reads _redirects before netlify.toml, whose last rule is the 404. "!" forces the
  // rewrite, as `force = true` does there.
  const rewrites = localizedPaths.map((page) => `${page} ${page}/index.html 200!`);
  return { _redirects: `${rewrites.join("\n")}\n` };
}
