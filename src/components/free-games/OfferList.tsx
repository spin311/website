import React from "react";

type Offer = {
  title: string;
  store: string;
  url: string;
  endsAt: string | null;
};

type OfferListProps = {
  offers: Offer[];
  /** The line about the offer's end, or null when it has none. */
  endText: (endsAt: string) => string;
};

/** A plain list of links, for the offers that don't need a card. */
function OfferList({ offers, endText }: OfferListProps) {
  return (
    <ul className="fg-offers">
      {offers.map(({ title, store, url, endsAt }) => (
        <li key={`${url} ${endsAt}`}>
          <a href={url} target="_blank" rel="noopener noreferrer">
            {title}
          </a>{" "}
          <span className="fg-when">
            {store}
            {endsAt && (
              <>
                {" · "}
                <time dateTime={endsAt.slice(0, 10)}>{endText(endsAt)}</time>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default OfferList;
