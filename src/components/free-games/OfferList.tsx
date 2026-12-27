import React from "react";

import type { PastGame } from "../../../scripts/free-games/model.mjs";

type OfferListProps = {
  offers: PastGame[];
  /** The line about the offer's end. */
  endText: (endsAt: string) => string;
};

/** Compact rows for offers that are over: the title is the link. */
function OfferList({ offers, endText }: OfferListProps) {
  return (
    <ul className="fg-offers">
      {offers.map(({ title, store, url, endsAt }) => (
        <li key={`${url} ${endsAt}`} className="fg-offer">
          <p className="fg-offer-title">
            <a href={url} target="_blank" rel="noopener noreferrer">
              {title}
            </a>
          </p>
          <p className="fg-when">
            {store} ·{" "}
            <time dateTime={endsAt.slice(0, 10)}>{endText(endsAt)}</time>
          </p>
        </li>
      ))}
    </ul>
  );
}

export default OfferList;
