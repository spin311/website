// The routing rules and headers written into build/. Both hosts read a file named _redirects but
// understand different rules, so each build gets only its own host's files.
const APP_RELEASE = "https://github.com/spin311/website/releases/download/android-apps";

// Netlify's copies of these are in netlify.toml.
const CLOUDFLARE_REDIRECTS = `/assets/files/Gobar.apk ${APP_RELEASE}/Gobar.apk 301
/assets/files/KeSi.apk ${APP_RELEASE}/KeSi.apk 301
`;

const CLOUDFLARE_HEADERS = `/*
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: base-uri 'self'; frame-ancestors 'self'
/static/*
  Cache-Control: public, max-age=31536000, immutable
/assets/flags/*
  Cache-Control: public, max-age=86400
/assets/images/*
  Cache-Control: public, max-age=86400
/assets/svgs/*
  Cache-Control: public, max-age=86400
/free-games.json
  Access-Control-Allow-Origin: *
/free-games.xml
  Content-Type: application/rss+xml; charset=UTF-8
  Access-Control-Allow-Origin: *
/llms.txt
  Content-Type: text/plain; charset=UTF-8
/robots.txt
  Content-Type: text/plain; charset=UTF-8
`;

/** /zh-CN/contact to /zh-cn/contact: Netlify ignores capitals in an address, Cloudflare doesn't. */
function languageRedirects(localizedPaths) {
  const prefixes = new Set(localizedPaths.map((page) => page.split("/")[1]));
  return [...prefixes]
    .filter((prefix) => prefix.includes("-"))
    .map((prefix) => {
      const [language, region] = prefix.split("-");
      const code = `${language}-${region.toUpperCase()}`;
      return `/${code} /${prefix} 301\n/${code}/* /${prefix}/:splat 301\n`;
    })
    .join("");
}

/**
 * @param {boolean} isNetlify
 * @param {string[]} localizedPaths
 * @returns {Record<string, string>} File name to content.
 */
export function hostFiles(isNetlify, localizedPaths) {
  if (!isNetlify) {
    return {
      _redirects: CLOUDFLARE_REDIRECTS + languageRedirects(localizedPaths),
      _headers: CLOUDFLARE_HEADERS,
    };
  }
  // Netlify reads _redirects before netlify.toml, whose last rule is the 404. "!" forces the
  // rewrite, as `force = true` does there.
  const rewrites = localizedPaths.map((page) => `${page} ${page}/index.html 200!`);
  return { _redirects: `${rewrites.join("\n")}\n` };
}
