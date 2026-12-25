// Opens the free games pages in Firefox and Chromium and fails when something covers its
// neighbour or leaves its box. The browsers size the cards' shared rows differently, so one can
// be broken while the other looks fine. The games are made up: long and short ones, whatever
// the stores give away today.
//
// Needs the browsers once: npx playwright-core install firefox chromium
// Or use another Playwright that has them: PLAYWRIGHT_CORE_PATH, as in scripts/og/README.txt
import { createRequire } from "node:module";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const { chromium, firefox } = require(process.env.PLAYWRIGHT_CORE_PATH ?? "playwright-core");

const PAGES = ["/free-games", "/free-games/epic"];
const LANGUAGES = ["", "/de", "/ja", "/th"];
const WIDTHS = [1920, 1440, 1024, 768, 601, 375, 320];
const HOUR_MS = 3_600_000;

const isoIn = (hours) => new Date(Date.now() + hours * HOUR_MS).toISOString();

function game(id, overrides = {}) {
  return {
    id,
    title: `Game ${id}`,
    store: "Epic Games",
    isStoreLink: true,
    url: "https://example.com/",
    image: "/assets/images/claimer.webp",
    worth: "$4.99",
    platforms: null,
    startsAt: null,
    endsAt: isoIn(100),
    isEndDateOnly: false,
    addedAt: isoIn(-10),
    details: { tags: ["action", "rpg", "puzzle"], usesAi: null, isMature: null, positivePercent: 88 },
    ...overrides,
  };
}

const LONG_TITLE = "The Extraordinarily Long Adventures of Somebody: Definitive Anniversary Edition";
const allLabels = { tags: ["action"], usesAi: true, isMature: true, positivePercent: 100 };

/** Seven cards: the last one is alone in its row with two columns and with three. */
const sevenGames = (prefix, overrides) => [
  game(`${prefix}1`, { title: LONG_TITLE, details: allLabels, ...overrides }),
  game(`${prefix}2`, { image: null, worth: null, details: undefined, ...overrides }),
  ...[3, 4, 5, 6].map((n) => game(`${prefix}${n}`, overrides)),
  game(`${prefix}7`, { title: LONG_TITLE, ...overrides }),
];

const DATA = {
  updatedAt: isoIn(0),
  games: [
    ...sevenGames("free"),
    ...sevenGames("next", { startsAt: isoIn(5) }),
    ...sevenGames("phone", { platforms: "Android, iOS" }),
    ...sevenGames("key", { store: "Steam", isStoreLink: false, url: "https://a-long-giveaway-site.example.com/" }),
  ],
  extras: sevenGames("dlc", { store: "Steam", kind: "discount", baseGame: LONG_TITLE }),
  past: [{ title: LONG_TITLE, store: "Epic Games", url: "https://example.com/", endsAt: isoIn(-20) }],
  failedSources: [],
};

/** Serves the made-up games in place of the ones scripts/free-games/fetch.mjs writes. */
const madeUpGames = {
  name: "made-up-games",
  enforce: "pre",
  load: (id) =>
    id.endsWith("/free-games/freeGamesData.ts")
      ? `export const FREE_GAMES_DATA = ${JSON.stringify(DATA)};`
      : undefined,
};

/** Runs in the page. */
function findProblems() {
  const TOLERANCE_PX = 1;
  const problems = [];
  const name = (element) =>
    `${element.tagName.toLowerCase()}${element.id && `#${element.id}`}.${element.className} "${element.textContent.trim().slice(0, 30)}"`;
  const isShown = (element) => {
    const { width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0 && !element.closest(".fg-hidden, svg");
  };

  if (document.documentElement.scrollWidth > window.innerWidth + TOLERANCE_PX) {
    problems.push(`the page is ${document.documentElement.scrollWidth}px wide`);
  }
  for (const box of document.querySelectorAll("main section, .fg-grid, .fg-card, .fg-offer")) {
    const outer = box.getBoundingClientRect();
    for (const element of [...box.querySelectorAll("*")].filter(isShown)) {
      const inner = element.getBoundingClientRect();
      const over = Math.max(inner.bottom - outer.bottom, inner.right - outer.right, outer.left - inner.left);
      if (over > TOLERANCE_PX) {
        problems.push(`${name(element)} leaves ${name(box)} by ${Math.round(over)}px`);
      }
    }
  }
  for (const parent of document.querySelectorAll("main, main section, .fg-grid, .fg-body, .fg-price")) {
    const parts = [...parent.children].filter(isShown);
    parts.forEach((part, index) => {
      const a = part.getBoundingClientRect();
      for (const other of parts.slice(index + 1)) {
        const b = other.getBoundingClientRect();
        const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        if (height > TOLERANCE_PX && width > TOLERANCE_PX) {
          problems.push(`${name(part)} and ${name(other)} overlap by ${Math.round(height)}px`);
        }
      }
    });
  }
  return problems;
}

async function checkBrowser(browserType, origin) {
  const browser = await browserType.launch();
  const failures = [];
  try {
    const page = await browser.newPage();
    for (const path of LANGUAGES.flatMap((language) => PAGES.map((page) => language + page))) {
      await page.goto(origin + path);
      // Fails when the page doesn't show the made-up games
      await page.locator(".fg-card", { hasText: "Game free3" }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const problems = await page.evaluate(findProblems);
        failures.push(...problems.map((problem) => `${browserType.name()} ${width}px ${path}: ${problem}`));
      }
    }
  } finally {
    await browser.close();
  }
  return failures;
}

const server = await createServer({
  plugins: [madeUpGames],
  server: { port: 0, hmr: false },
  logLevel: "error",
});
await server.listen();
const { port } = server.httpServer.address();
try {
  const origin = `http://localhost:${port}`;
  const failures = (await Promise.all([firefox, chromium].map((type) => checkBrowser(type, origin)))).flat();
  if (failures.length > 0) {
    console.error(failures.slice(0, 40).join("\n"));
    console.error(`${failures.length} layout problems`);
    process.exitCode = 1;
  } else {
    console.log(`No overlaps in Firefox or Chromium: ${LANGUAGES.length * PAGES.length} pages at ${WIDTHS.length} widths.`);
  }
} finally {
  await server.close();
}
