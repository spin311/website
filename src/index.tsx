import React from "react";
import { hydrateRoot, createRoot } from "react-dom/client";
import "./fonts.css";
import "./index.css";
import "./fontAwesome";
import { BrowserRouter } from "react-router-dom";

import AppRoutes, { preloadRoute } from "./AppRoutes";
import {
  canHydratePrerenderedHtml,
  localizedLanding,
  visitLanguage,
} from "./helpers/preferences";
import { loadedTranslations, loadTranslations } from "./helpers/translations";
import { passOnVisitSource } from "./helpers/visitSource";

// A deploy replaces the hashed route chunks, so a tab opened before it can ask for
// files that no longer exist. Reload to pick up the new index.html, at most once per
// RELOAD_GUARD_MS so a chunk that is really missing can't cause a reload loop.
const RELOAD_GUARD_MS = 10_000;
const LAST_RELOAD_KEY = "lastChunkErrorReload";
// A language's text (es-<hash>.js, zh-CN-<hash>.js, ...) is not a route chunk: when it
// fails, the page stays in English (LanguageProvider) instead of reloading, which would
// lose the visit offline. Safari's error names no file, so there it still reloads.
const TRANSLATION_CHUNK =
  /\/(?:es|fr|pt-BR|vi|zh-CN|zh-TW|pl|it|de|ja|th)-[\w-]+\.js\b/;
window.addEventListener("vite:preloadError", (event) => {
  if (TRANSLATION_CHUNK.test(String(event.payload?.message ?? ""))) {
    return;
  }
  const lastReload = Number(sessionStorage.getItem(LAST_RELOAD_KEY) ?? 0);
  if (Date.now() - lastReload < RELOAD_GUARD_MS) {
    return;
  }
  sessionStorage.setItem(LAST_RELOAD_KEY, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

// How long the prerendered page waits for a language's text before rendering in English
const TRANSLATION_WAIT_MS = 3_000;

const container = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </React.StrictMode>
);

passOnVisitSource(window.location.search);

// Netlify serves every page prerendered (scripts/prerender.mjs). That HTML shows the
// default visit (English, light theme), so only visitors who match it can hydrate it;
// everyone else, and `vite dev` where #root is empty, gets a client render. The route's
// chunk, and the text of a language outside the main bundle, are loaded first so
// the prerendered page stays on screen until the app can replace it, with no blank
// frame or English flash in between.
const landing = localizedLanding(
  window.location.pathname,
  window.location.search,
  window.location.hash,
);
if (landing) {
  window.history.replaceState(null, "", landing);
}
const { pathname, search } = window.location;
const language = visitLanguage(pathname, search);
// After a move to another language's URL the HTML is still the English page's
const canHydrate =
  !landing &&
  container.hasChildNodes() &&
  canHydratePrerenderedHtml(pathname, search);
if (canHydrate && loadedTranslations(language)) {
  hydrateRoot(container, app);
} else {
  const render = () => {
    // A page in its URL's language matches its HTML once that language's text is here
    if (canHydrate && loadedTranslations(language)) {
      hydrateRoot(container, app);
      return;
    }
    document.documentElement.lang = language;
    createRoot(container).render(app);
  };
  Promise.all([
    preloadRoute(pathname.replace(/(.)\/$/, "$1")).catch(() => undefined),
    // A failed or slow load leaves the page in English (LanguageProvider), which
    // switches when the file arrives; a stalled request must not keep the page frozen
    Promise.race([
      loadTranslations(language).catch((error) =>
        console.warn(`Could not load the ${language} text`, error),
      ),
      new Promise((resolve) => setTimeout(resolve, TRANSLATION_WAIT_MS)),
    ]),
  ]).then(render, render);
}
