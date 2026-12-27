import { parse } from "node-html-parser";

// A redirect has no content, and hosts differ in whether they send these with it.
const CONTENT_HEADERS = ["content-type", "cache-control"];
const HEADERS = [
  "access-control-allow-origin",
  "x-robots-tag",
];

/** "public,max-age=0" and "public, max-age=0" are the same header. */
const normalized = (value) =>
  (value ?? "")
    .toLowerCase()
    .replace(/\s*([,;])\s*/g, "$1")
    .replace("application/javascript", "text/javascript");

/** @param {string} location @param {string} origin */
const withoutOrigin = (location, origin) =>
  location.startsWith(`${origin}/`) ? location.slice(origin.length) : location;

/** Scripts a host adds to the page: another site's, or Cloudflare's own under /cdn-cgi/. */
function addedScripts(html, origin) {
  return html
    .querySelectorAll("script")
    .map((script) => script.getAttribute("src") ?? script.text.match(/\/cdn-cgi\/[^"'\s]*/)?.[0])
    .filter((src) => src)
    .filter((src) => src.includes("/cdn-cgi/") || new URL(src, origin).origin !== origin);
}

/** Without an encoding in the header, a module script is UTF-8 and a page's meta tag decides. */
function contentType(value, html) {
  const type = normalized(value);
  const charset = html?.querySelector("meta[charset]")?.getAttribute("charset")?.toLowerCase();
  const isSettled = type.startsWith("text/javascript") || charset === "utf-8";
  return isSettled ? type.replace(";charset=utf-8", "") : type;
}

/**
 * What must be the same on both hosts.
 * @param {Response} response
 * @param {string} body
 * @param {string} origin
 */
export function readPage(response, body, origin) {
  const isHtml = normalized(response.headers.get("content-type")).startsWith("text/html");
  const html = isHtml ? parse(body) : null;
  const isRedirect = response.status >= 300 && response.status < 400;
  const headers = isRedirect ? HEADERS : [...CONTENT_HEADERS, ...HEADERS];
  return {
    fields: {
      status: String(response.status),
      location: withoutOrigin(response.headers.get("location") ?? "", origin),
      title: html?.querySelector("title")?.text ?? "",
      canonical: html?.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
      lang: html?.querySelector("html")?.getAttribute("lang") ?? "",
      ...Object.fromEntries(
        headers.map((name) => {
          const value = response.headers.get(name);
          return [name, name === "content-type" ? contentType(value, html) : normalized(value)];
        }),
      ),
      // netlify.app adds includeSubDomains and preload, which the site's own domain doesn't have
      "strict-transport-security":
        response.headers.get("strict-transport-security")?.match(/max-age=\d+/)?.[0] ?? "",
    },
    cookie: response.headers.get("set-cookie"),
    scripts: html ? addedScripts(html, origin) : [],
  };
}

/**
 * @param {ReturnType<typeof readPage>} expected The old host's page.
 * @param {ReturnType<typeof readPage>} actual The new host's page.
 * @returns {string[]} One line for each difference.
 */
export function comparePage(expected, actual) {
  const names = new Set([...Object.keys(expected.fields), ...Object.keys(actual.fields)]);
  const changed = [...names]
    .map((name) => ({ name, before: expected.fields[name], after: actual.fields[name] }))
    .filter(({ before, after }) => before !== after)
    .map(({ name, before = "", after = "" }) => `${name}: "${before}" is now "${after}"`);
  return [
    ...changed,
    ...(actual.cookie ? [`sets a cookie: ${actual.cookie.split("=")[0]}`] : []),
    ...actual.scripts.map((src) => `added script: ${src}`),
  ];
}
