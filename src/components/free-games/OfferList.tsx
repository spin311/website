import React from "react";

// What gamerpower.mjs calls a store it doesn't know
const UNKNOWN_STORE = "Other";

type Offer = {
  title: string;
  store: string;
  url: string;
  endsAt: string | null;
  image?: string | null;
};

type OfferListProps = {
  offers: Offer[];
  /** The line about the offer's end. */
  endText: (endsAt: string | null) => string;
  /** The button's text; without one the title is the link. */
  action?: string;
};

/** Compact rows with the picture, text and button always in the same place. */
function OfferList({ offers, endText, action }: OfferListProps) {
  return (
    <ul className="fg-offers">
      {offers.map(({ title, store, url, endsAt, image }) => (
        <li key={`${url} ${endsAt}`} className="fg-offer">
          {image && (
            <img src={image} alt="" loading="lazy" width={460} height={215} />
          )}
          <div>
            <p className="fg-offer-title">
              {action ? (
                title
              ) : (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {title}
                </a>
              )}
            </p>
            <p className="fg-when">
              {store !== UNKNOWN_STORE && `${store} · `}
              {endsAt ? (
                <time dateTime={endsAt.slice(0, 10)}>{endText(endsAt)}</time>
              ) : (
                endText(null)
              )}
            </p>
          </div>
          {action && (
            <a
              className="fg-claim"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${action}: ${title}`}
            >
              {action}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

export default OfferList;
