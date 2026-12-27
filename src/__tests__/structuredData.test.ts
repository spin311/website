import { describe, expect, it } from "vitest";

import { faqPage, freeGamesList, serializeJsonLd } from "../seo/structuredData";

describe("serializeJsonLd", () => {
  it("can't close the script tag it is written into", () => {
    const json = serializeJsonLd({ name: "</script><b>" });

    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual({ name: "</script><b>" });
  });
});

describe("faqPage", () => {
  it("pairs each question with its answer", () => {
    expect(
      faqPage([{ question: "Is it free?", answer: "Yes." }]).mainEntity,
    ).toEqual([
      {
        "@type": "Question",
        name: "Is it free?",
        acceptedAnswer: { "@type": "Answer", text: "Yes." },
      },
    ]);
  });
});

describe("freeGamesList", () => {
  const game = {
    title: "A Game",
    url: "https://store.steampowered.com/app/1/",
    store: "Steam",
    endsAt: "2026-12-24T23:59:59.000Z",
  };

  it("numbers the games and gives the last free day", () => {
    const list = freeGamesList("Free", [game, { ...game, title: "B Game" }]);

    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement.map((entry) => entry.position)).toEqual([1, 2]);
    expect(list.itemListElement[0].item.offers).toMatchObject({
      price: "0",
      priceValidUntil: "2026-12-24",
    });
  });

  it("leaves the end out when the store gives none", () => {
    const [entry] = freeGamesList("Free", [
      { ...game, endsAt: null },
    ]).itemListElement;

    expect(entry.item.offers).not.toHaveProperty("priceValidUntil");
  });
});
