import { CURRENT_SPONSOR } from "../extensions/donate/sponsor";

const MAX_SPONSORS = 2;

/** CURRENT_SPONSOR holds one sponsor: set this to 0 by hand when a second one pays. */
export const OPEN_SPONSOR_PLACES = MAX_SPONSORS - (CURRENT_SPONSOR ? 1 : 0);

/**
 * Reach on fixed dates. Views are GitHub's traffic numbers and searches Google Search
 * Console's, both for the same 7 days. Update every number together with the dates.
 */
export const REACH = {
  period: "16 to 22 December 2026",
  checked: "25 December 2026",
  views: {
    freeGameClaimer: 16351,
    searchAutomaticRewards: 385,
    prolificStudiesNotifier: 23,
  },
  stars: 3193,
  googleClicks: 8394,
} as const;

type Tier = { price: string; name: string; gets: string };

/** The same tiers as on GitHub Sponsors, where they are bought. */
export const PERSONAL_TIERS: Tier[] = [
  {
    price: "$2 a month",
    name: "Supporter",
    gets: "Your avatar on my GitHub Sponsors page.",
  },
  {
    price: "$5 a month",
    name: "Backer",
    gets: "Your name and avatar in all three READMEs.",
  },
  {
    price: "$15 a month",
    name: "Champion",
    gets: "The biggest personal card in all three READMEs, with a short message and a link, and your name in every release's notes.",
  },
  {
    price: "$50 once",
    name: "Big thanks",
    gets: "A card under Past sponsors in all three READMEs, with a short message and a link.",
  },
];
