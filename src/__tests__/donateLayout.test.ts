import { describe, expect, it } from "vitest";

import { donateLayout } from "../components/extensions/donate/donateLayout";
import { PIX_URL, pixUrl } from "../components/extensions/extensionInfo";
import { ALL_LANGUAGES } from "../helpers/languages";
import { Language } from "../types/enums";

describe("donateLayout", () => {
  it("puts GitHub Sponsors first for English and most languages", () => {
    for (const language of [
      Language.ENGLISH,
      Language.SLOVENIAN,
      Language.SPANISH,
      Language.FRENCH,
      Language.VIETNAMESE,
    ]) {
      const layout = donateLayout(language);
      expect(layout.monthly).toEqual(["github", "paypal"]);
      expect(layout.once).toEqual(["github", "paypal", "kofi"]);
      expect(layout.showGithubPreferred).toBe(true);
      expect(layout.onceNoteKey).toBeUndefined();
    }
  });

  it("puts Ko-fi and PayPal before GitHub in Chinese, with the UnionPay note", () => {
    for (const language of [
      Language.CHINESE_SIMPLIFIED,
      Language.CHINESE_TRADITIONAL,
    ]) {
      const layout = donateLayout(language);
      expect(layout.monthly).toEqual(["paypal", "github"]);
      expect(layout.once).toEqual(["kofi", "paypal", "github"]);
      expect(layout.showGithubPreferred).toBe(false);
      expect(layout.onceNoteKey).toBe("unionpay_note");
    }
  });

  it("puts Pix first for one-time gifts in Brazilian Portuguese", () => {
    const layout = donateLayout(Language.PORTUGUESE_BRAZIL);
    expect(layout.monthly).toEqual(["github", "paypal"]);
    expect(layout.once).toEqual(["pix", "github", "paypal", "kofi"]);
    expect(layout.showGithubPreferred).toBe(false);
    expect(layout.onceNoteKey).toBe("pix_note");
  });

  it("offers Pix only in Brazilian Portuguese, and never monthly", () => {
    for (const language of ALL_LANGUAGES) {
      const layout = donateLayout(language);
      expect(layout.monthly).not.toContain("pix");
      expect(layout.once.includes("pix")).toBe(
        language === Language.PORTUGUESE_BRAZIL,
      );
    }
  });

  it("keeps GitHub Sponsors and PayPal in every language", () => {
    for (const language of ALL_LANGUAGES) {
      const { monthly, once } = donateLayout(language);
      expect(monthly).toEqual(expect.arrayContaining(["github", "paypal"]));
      expect(once).toEqual(
        expect.arrayContaining(["github", "paypal", "kofi"]),
      );
    }
  });
});

describe("pixUrl", () => {
  it("opens the Stripe payment link with the page's source as the reference", () => {
    expect(pixUrl("epic-free-games-claim-popup")).toBe(
      `${PIX_URL}?client_reference_id=epic-free-games-claim-popup`,
    );
  });

  it("points at Stripe's payment link host", () => {
    expect(new URL(PIX_URL).host).toBe("buy.stripe.com");
  });
});
