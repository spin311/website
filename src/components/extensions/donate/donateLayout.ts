import { Language } from "../../../types/enums";

/** A way to give, shown as a button on /donate. */
export type DonateMethod = "github" | "paypal" | "kofi" | "pix";

export type DonateLayout = {
  /** The monthly card's buttons, in order. The first gets the filled style. */
  monthly: readonly DonateMethod[];
  /** The one-time card's buttons, in order. The first gets the filled style. */
  once: readonly DonateMethod[];
  /** The "GitHub Sponsors is the best option" line, only where GitHub comes first. */
  showGithubPreferred: boolean;
  /** A note under the one-time buttons: a key in the DONATE translations. */
  onceNoteKey?: string;
};

const DEFAULT_LAYOUT: DonateLayout = {
  monthly: ["github", "paypal"],
  once: ["github", "paypal", "kofi"],
  showGithubPreferred: true,
};

// github.com is often slow or blocked from mainland China, and Ko-fi takes UnionPay cards.
const CHINESE_LAYOUT: DonateLayout = {
  monthly: ["paypal", "github"],
  once: ["kofi", "paypal", "github"],
  showGithubPreferred: false,
  onceNoteKey: "unionpay_note",
};

// Pix, through a Stripe payment link, lets Brazilians pay in reais without an
// international card. Stripe offers it for one-time payments only.
const BRAZILIAN_LAYOUT: DonateLayout = {
  monthly: ["github", "paypal"],
  once: ["pix", "github", "paypal", "kofi"],
  showGithubPreferred: false,
  onceNoteKey: "pix_note",
};

/** Which ways to give /donate shows, and in what order, for the page's language. */
export function donateLayout(language: Language): DonateLayout {
  switch (language) {
    case Language.CHINESE_SIMPLIFIED:
    case Language.CHINESE_TRADITIONAL:
      return CHINESE_LAYOUT;
    case Language.PORTUGUESE_BRAZIL:
      return BRAZILIAN_LAYOUT;
    default:
      return DEFAULT_LAYOUT;
  }
}
