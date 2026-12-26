// Checks that two hosts answer every address the same way, before and after a move:
//   npm run compare-hosts -- https://svitspindler.com https://<name>.workers.dev
// Exits with 1 when something differs.
import { comparePage, readPage } from "./comparePage.mjs";

const TIMEOUT_MS = 30_000;
const CONCURRENCY = 5;
// Besides the sitemap: what the extensions open, missing pages, files and old downloads.
const EXTRA_PATHS = [
  "/uninstall?extension=Free+Game+Claimer&v=4.1.0&browser=chrome&lang=zh-CN",
  "/donate?src=epic-free-games-claim-popup&lang=pt-BR",
  "/free-game-claimer?welcome=1&lang=zh-CN",
  "/nope",
  "/sl/nope",
  "/.well-known/ard.json",
  "/assets/files/Gobar.apk",
  "/assets/files/KeSi.apk",
  "/assets/CV/CV_ENG.pdf",
  "/assets/CV/CV_SLO.pdf",
  "/free-games.json",
  "/free-games.xml",
  "/sitemap.xml",
  "/robots.txt",
  "/llms.txt",
];
// A host may add scripts or cookies only for browsers.
const BROWSER_HEADERS = {
  accept: "text/html,application/xhtml+xml,*/*;q=0.8",
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
};
const SAME_BODY_PATHS = new Set(["/robots.txt", "/llms.txt", "/sitemap.xml"]);

const [oldOrigin, newOrigin] = process.argv.slice(2).map((url) => new URL(url).origin);
if (!oldOrigin || !newOrigin) {
  console.error("Usage: npm run compare-hosts -- <old origin> <new origin>");
  process.exit(2);
}

/** @param {string} origin @param {string} path */
async function load(origin, path) {
  const response = await fetch(`${origin}${path}`, {
    headers: BROWSER_HEADERS,
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await response.text();
  return { body, page: readPage(response, body, origin) };
}

/** @param {string} oldPath @param {string} [newPath] */
async function compare(oldPath, newPath = oldPath) {
  try {
    const [before, after] = await Promise.all([load(oldOrigin, oldPath), load(newOrigin, newPath)]);
    const isBodyChanged = SAME_BODY_PATHS.has(oldPath) && before.body !== after.body;
    return [...comparePage(before.page, after.page), ...(isBodyChanged ? ["content differs"] : [])];
  } catch (error) {
    return [`couldn't be read: ${error.cause?.message ?? error.message}`];
  }
}

const sitemap = await load(oldOrigin, "/sitemap.xml");
const sitemapPaths = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  ([, url]) => new URL(url).pathname,
);
if (sitemapPaths.length === 0) throw new Error(`${oldOrigin}/sitemap.xml lists no pages`);

// The hashed names differ when the free games changed between the two builds
const scriptPath = async (origin) => {
  const { body } = await load(origin, "/");
  const path = body.match(/\/static\/[^"]+\.js/)?.[0];
  if (!path) throw new Error(`${origin}/ loads no script from /static/`);
  return path;
};

const checks = [
  ...[...sitemapPaths, ...EXTRA_PATHS].map((path) => [path]),
  await Promise.all([scriptPath(oldOrigin), scriptPath(newOrigin)]),
];
const results = new Array(checks.length);
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < checks.length) {
      const index = next++;
      results[index] = await compare(...checks[index]);
    }
  }),
);

const different = checks.map(([path], index) => ({ path, lines: results[index] })).filter(
  ({ lines }) => lines.length > 0,
);
for (const { path, lines } of different) {
  console.log(`${path}\n${lines.map((line) => `  ${line}`).join("\n")}`);
}
console.log(`${checks.length} addresses compared, ${different.length} differ.`);
process.exit(different.length > 0 ? 1 : 0);
