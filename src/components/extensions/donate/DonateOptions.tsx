import React, { ReactNode, useId } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHeart } from "@fortawesome/free-solid-svg-icons";
import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { faPaypal } from "@fortawesome/free-brands-svg-icons/faPaypal";

import { useLanguage } from "../../../context/LanguageContext";
import { parseWithInternalLinks } from "../../../helpers/parseInternalLinks";
import { githubSponsorsUrl, KOFI_URL, PAYPAL_URL } from "../extensionInfo";
import Bitcoin from "./bitcoin/Bitcoin";

// Mirrors the monthly tiers on github.com/sponsors/spin311: update both together.
const TIER_KEYS = ["tier1", "tier2", "tier3"];

type DonateLinkProps = {
  href: string;
  /** The filled pink style, kept for GitHub Sponsors: the option I prefer. */
  isPreferred?: boolean;
  /** Space-separated ids; each card passes its heading, so the two "GitHub Sponsors" links differ. */
  describedBy?: string;
  children: ReactNode;
};

/** A full-width button that opens a payment page in a new tab. */
function DonateLink({
  href,
  isPreferred = false,
  describedBy,
  children,
}: DonateLinkProps) {
  const className = isPreferred
    ? "donate-button donate-button-sponsor"
    : "donate-button";
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-describedby={describedBy}
    >
      {children}
    </a>
  );
}

/** Monthly card: GitHub Sponsors first, then PayPal. */
function MonthlyCard({ source }: { source: string }) {
  const { text } = useLanguage();
  const headingId = useId();
  const paypalNoteId = useId();
  return (
    <div className="donate-card donate-sponsors">
      <h3 id={headingId}>
        <FontAwesomeIcon icon={faHeart} className="donate-heart" />
        {text.DONATE.monthly_title}
      </h3>
      <p>{text.DONATE.monthly_text}</p>
      <div className="donate-buttons">
        <DonateLink
          href={githubSponsorsUrl(source)}
          isPreferred
          describedBy={headingId}
        >
          <FontAwesomeIcon icon={faGithub} />
          {text.DONATE.sponsors_button}
        </DonateLink>
        <DonateLink
          href={PAYPAL_URL}
          describedBy={`${headingId} ${paypalNoteId}`}
        >
          <FontAwesomeIcon icon={faPaypal} className="donate-paypal-icon" />
          {text.DONATE.paypal}
        </DonateLink>
      </div>
      <p id={paypalNoteId} className="donate-small">
        {text.DONATE.paypal_monthly_note}
      </p>
    </div>
  );
}

/** One-time card: GitHub Sponsors first, then PayPal, Ko-fi and Bitcoin. */
function OnceCard({ source }: { source: string }) {
  const { text } = useLanguage();
  const headingId = useId();
  return (
    <div className="donate-card">
      <h3 id={headingId}>{text.DONATE.once_title}</h3>
      <p>{text.DONATE.once_text}</p>
      <div className="donate-buttons">
        <DonateLink
          href={githubSponsorsUrl(source, "one-time")}
          isPreferred
          describedBy={headingId}
        >
          <FontAwesomeIcon icon={faGithub} />
          {text.DONATE.sponsors_button}
        </DonateLink>
        <DonateLink href={PAYPAL_URL} describedBy={headingId}>
          <FontAwesomeIcon icon={faPaypal} className="donate-paypal-icon" />
          {text.DONATE.paypal}
        </DonateLink>
        <DonateLink href={KOFI_URL} describedBy={headingId}>
          <img
            className="donate-kofi-icon"
            src={`${import.meta.env.PUBLIC_URL ?? ""}/assets/svgs/ko-fi.svg`}
            alt=""
            width={20}
            height={20}
          />
          {text.DONATE.kofi}
        </DonateLink>
      </div>
      <Bitcoin />
    </div>
  );
}

/** What monthly supporters get, under both cards so the cards stay the same height. */
function Perks() {
  const { text } = useLanguage();
  return (
    <div className="donate-perks">
      <h3 className="donate-perks-title">{text.DONATE.perks_title}</h3>
      <ul className="donate-tiers">
        {TIER_KEYS.map((key) => (
          <li key={key}>
            <span className="donate-tier-price">
              {text.DONATE[`${key}_price`]}
            </span>{" "}
            {text.DONATE[key]}
          </li>
        ))}
      </ul>
      <p className="donate-small">
        {parseWithInternalLinks(text.DONATE.paypal_name_note)}
      </p>
    </div>
  );
}

/** Why GitHub comes first, the monthly and one-time cards, then the monthly perks. */
function DonateOptions({ source }: { source: string }) {
  const { text } = useLanguage();
  return (
    <>
      <p className="donate-preferred">{text.DONATE.github_preferred}</p>
      <div className="donate-options">
        <MonthlyCard source={source} />
        <OnceCard source={source} />
      </div>
      <Perks />
    </>
  );
}

export default DonateOptions;
