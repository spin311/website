import type { FreeGame } from "../../scripts/free-games/model.mjs";

/** `<` is escaped so a value can never close the script tag. */
export const serializeJsonLd = (data: object) =>
  JSON.stringify(data).replace(/</g, "\\u003c");

/** Answers may hold the links and formatting the page shows: FAQPage allows HTML there. */
export function faqPage(questions: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

export function freeGamesList(
  name: string,
  games: Pick<FreeGame, "title" | "url" | "store" | "endsAt">[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: games.length,
    itemListElement: games.map((game, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "VideoGame",
        name: game.title,
        url: game.url,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          url: game.url,
          seller: { "@type": "Organization", name: game.store },
          ...(game.endsAt ? { priceValidUntil: game.endsAt.slice(0, 10) } : {}),
        },
      },
    })),
  };
}
