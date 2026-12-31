import enText from "../assets/translations/en.json";
import {
  FREE_GAME_CLAIMER,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
  type ExtensionInfo,
} from "../components/extensions/extensionInfo";
import { localizedLanguages, localizedPath } from "../helpers/localizedPaths";
import { Language } from "../types/enums";

/**
 * Single source of every page's <head> data. The prerender (scripts/prerender.mjs, through
 * src/entry-server.tsx) and the client's <RouteMeta> both read it, so the HTML that
 * crawlers get and what the app sets after it starts can't drift apart.
 */

export type Translations = Record<string, Record<string, string>>;

export const SITE_URL = "https://svitspindler.com";
export const SITE_NAME = "Svit Spindler";
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;
const PERSON_ID = `${SITE_URL}/#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** Pages that crawlers should not index; also left out of the sitemap. */
export const NOINDEX_PATHS = ["/uninstall", "/free-games/email"];

type ShareImage =
  | "home"
  | "free-game-claimer"
  | "prolific-studies-notifier"
  | "free-games";

const SHARE_IMAGE_PATHS: Record<ShareImage, string> = {
  home: "/assets/og/home.png",
  "free-game-claimer": "/assets/og/free-game-claimer.png",
  "prolific-studies-notifier": "/assets/og/prolific-studies-notifier.png",
  // Made at every build from that day's games (scripts/free-games/shareImage.mjs)
  "free-games": "/assets/free-games/share.jpg",
};

export type PageMeta = {
  path: string;
  title: string;
  description: string;
  canonical: string;
  /** Every language version of the page, itself included; empty if it has only one. */
  alternates: { hrefLang: string; href: string }[];
  noindex: boolean;
  image: { url: string; alt: string; width: number; height: number };
  jsonLd: object[];
};

type RouteDefinition = {
  path: string;
  /** Title and description; from the page's language. */
  meta: (text: Translations) => { title: string; description: string };
  image?: ShareImage;
  jsonLd?: (meta: { title: string; description: string }) => object[];
};

/** The translation group whose `image_alt` describes the image. */
const IMAGE_ALT_GROUPS: Record<ShareImage, string> = {
  home: "HOME",
  "free-game-claimer": "CLAIMER",
  "prolific-studies-notifier": "PROLIFIC",
  "free-games": "FREE_GAMES",
};

const withoutQuery = (url: string) => url.split("?")[0];

const personReference = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
};

const person = {
  ...personReference,
  jobTitle: "Full-Stack Software Engineer",
  image: `${SITE_URL}/assets/images/profile@2x.webp`,
  email: "mailto:svit.spindler@gmail.com",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Ljubljana",
    addressCountry: "SI",
  },
  worksFor: {
    "@type": "Organization",
    name: "Opti Solutions",
    url: "https://opti-solutions.si/",
  },
  alumniOf: {
    "@type": "CollegeOrUniversity",
    name: "University of Ljubljana, Faculty of Computer and Information Science",
  },
  knowsAbout: [
    "Java",
    "Spring Boot",
    "Kotlin",
    "TypeScript",
    "React",
    "Next.js",
    "PostgreSQL",
    "Docker",
  ],
  sameAs: [
    "https://www.linkedin.com/in/svit-spindler-591a7a28b/",
    "https://github.com/spin311",
  ],
};

const website = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  author: { "@id": PERSON_ID },
};

function softwareApplication(extension: ExtensionInfo) {
  const stores = [
    withoutQuery(extension.chromeUrl),
    withoutQuery(extension.firefoxUrl),
    extension.githubUrl,
  ];
  return ({ description }: { title: string; description: string }) => [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: extension.name,
      description,
      url: `${SITE_URL}${extension.page}`,
      applicationCategory: "BrowserApplication",
      operatingSystem: "Chrome, Firefox",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      author: personReference,
      installUrl: stores[0],
      sameAs: stores,
    },
  ];
}

const ROUTES: RouteDefinition[] = [
  {
    path: "/",
    meta: (text) => ({
      title: text.HOME.meta_title,
      description: text.HOME.meta_description,
    }),
    jsonLd: () => [
      { "@context": "https://schema.org", ...person },
      { "@context": "https://schema.org", ...website },
    ],
  },
  {
    path: "/contact",
    meta: (text) => ({
      title: text.CONTACT.meta_title,
      description: text.CONTACT.meta_description,
    }),
  },
  {
    path: "/privacy",
    meta: (text) => ({
      title: text.PRIVACY.meta_title,
      description: text.PRIVACY.meta_description,
    }),
  },
  {
    path: "/donate",
    meta: (text) => ({
      title: text.DONATE.page_meta_title,
      description: text.DONATE.page_meta_description,
    }),
  },
  {
    path: "/sponsors",
    // English in every language, like the page
    meta: () => ({
      title: "Sponsor my extensions | Svit Spindler",
      description:
        "What sponsors of Free Game Claimer, Search Automatic Rewards and Prolific Studies Notifier get, what it costs, how many people use the extensions and how to apply.",
    }),
  },
  {
    path: "/uninstall",
    meta: (text) => ({
      title: text.UNINSTALL.meta_title,
      description: text.UNINSTALL.meta_description,
    }),
  },
  {
    path: "/microsoft-automatic-rewards",
    meta: (text) => ({
      title: text.MICROSOFT.meta_title,
      description: text.MICROSOFT.meta_description,
    }),
    jsonLd: softwareApplication(SEARCH_AUTOMATIC_REWARDS),
  },
  {
    path: "/microsoft-automatic-rewards/mobile/privacy",
    meta: (text) => ({
      title: text.APP_PRIVACY.meta_title,
      description: text.APP_PRIVACY.meta_description,
    }),
  },
  {
    path: "/microsoft-automatic-rewards/mobile/website",
    meta: (text) => ({
      title: text.WEBSITE.meta_title,
      description: text.WEBSITE.meta_description,
    }),
  },
  {
    path: "/microsoft-automatic-rewards/mobile/test-app",
    meta: (text) => ({
      title: text.MICROSOFT.test_meta_title,
      description: text.MICROSOFT.test_meta_description,
    }),
  },
  {
    path: "/prolific-studies-notifier",
    meta: (text) => ({
      title: text.PROLIFIC.meta_title,
      description: text.PROLIFIC.meta_description,
    }),
    image: "prolific-studies-notifier",
    jsonLd: softwareApplication(PROLIFIC_STUDIES_NOTIFIER),
  },
  {
    path: "/free-game-claimer",
    meta: (text) => ({
      title: text.CLAIMER.meta_title,
      description: text.CLAIMER.meta_description,
    }),
    image: "free-game-claimer",
    jsonLd: softwareApplication(FREE_GAME_CLAIMER),
  },
  {
    path: "/free-games",
    meta: (text) => ({
      title: text.FREE_GAMES.meta_title,
      description: text.FREE_GAMES.meta_description,
    }),
    image: "free-games",
  },
  {
    path: "/free-games/epic",
    meta: (text) => ({
      title: text.FREE_GAMES_EPIC.meta_title,
      description: text.FREE_GAMES_EPIC.meta_description,
    }),
    image: "free-games",
  },
  {
    path: "/free-games/email",
    meta: (text) => ({
      title: `${text.EMAIL_LIST.title} | ${SITE_NAME}`,
      description: text.EMAIL_LIST.lead,
    }),
  },
];

/** Not a route of its own: the page behind the `*` route and Netlify's 404. */
export const NOT_FOUND_PATH = "/404";
const NOT_FOUND: RouteDefinition = {
  path: NOT_FOUND_PATH,
  meta: (text) => ({
    title: `404 ${text.GENERAL.not_found} | ${SITE_NAME}`,
    description: text.GENERAL.not_found_text,
  }),
};

/** Paths the prerender writes a page for, with the not-found page last. */
export const PRERENDER_PATHS = ROUTES.map((route) => route.path);

function canonicalUrl(path: string): string {
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

function alternateUrls(path: string): PageMeta["alternates"] {
  const languages = localizedLanguages(path);
  if (languages.length === 0) {
    return [];
  }
  const english = canonicalUrl(path);
  return [
    { hrefLang: "x-default", href: english },
    { hrefLang: Language.ENGLISH, href: english },
    ...languages.map((language) => ({
      hrefLang: language,
      href: canonicalUrl(localizedPath(path, language)),
    })),
  ];
}

/**
 * Everything a page puts in <head>. `text` is the current language's translations, and
 * `urlLanguage` the language in the page's URL: without one, the page is the English
 * version to search engines, whatever language the visitor sees it in.
 */
export function getPageMeta(
  path: string,
  text: Translations = enText,
  urlLanguage: Language = Language.ENGLISH,
): PageMeta {
  const route =
    ROUTES.find((candidate) => candidate.path === path) ?? NOT_FOUND;
  const meta = route.meta(text);
  const image = route.image ?? "home";
  return {
    path: route.path,
    ...meta,
    canonical: canonicalUrl(localizedPath(route.path, urlLanguage)),
    alternates: alternateUrls(route.path),
    noindex: route === NOT_FOUND || NOINDEX_PATHS.includes(route.path),
    image: {
      url: `${SITE_URL}${SHARE_IMAGE_PATHS[image]}`,
      alt: text[IMAGE_ALT_GROUPS[image]].image_alt,
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
    },
    jsonLd: route.jsonLd?.(meta) ?? [],
  };
}
