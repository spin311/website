import React, { useId } from "react";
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

/** Monthly card: PayPal first, then GitHub Sponsors, then what supporters get. */
function MonthlyCard({ source }: { source: string }) {
  const { text, formatHtml } = useLanguage();
  const paypalNoteId = useId();
  const githubNoteId = useId();
  return (
    <div className="donate-card donate-sponsors">
      <h3>
        <FontAwesomeIcon icon={faHeart} className="donate-heart" />
        {text.DONATE.monthly_title}
      </h3>
      <p>{text.DONATE.monthly_text}</p>
      <a
        className="donate-button donate-button-full donate-button-sponsor"
        href={PAYPAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-describedby={paypalNoteId}
      >
        <FontAwesomeIcon icon={faPaypal} />
        {text.DONATE.paypal_monthly}
      </a>
      <p id={paypalNoteId} className="donate-small">
        {text.DONATE.paypal_monthly_note}
      </p>
      <a
        className="donate-button donate-button-full"
        href={githubSponsorsUrl(source)}
        target="_blank"
        rel="noopener noreferrer"
        aria-describedby={githubNoteId}
      >
        <FontAwesomeIcon icon={faGithub} />
        {text.DONATE.sponsors_button}
      </a>
      <p id={githubNoteId} className="donate-small">
        {text.DONATE.github_note}
      </p>
      <h4 className="donate-perks-title">{text.DONATE.perks_title}</h4>
      <ul className="donate-tiers">
        {TIER_KEYS.map((key) => (
          <li key={key}>{formatHtml(text.DONATE[key])}</li>
        ))}
      </ul>
      <p className="donate-small">
        {parseWithInternalLinks(text.DONATE.paypal_name_note)}
      </p>
    </div>
  );
}

/** One-time card: PayPal or card, Ko-fi, Bitcoin. */
function OnceCard() {
  const { text } = useLanguage();
  return (
    <div className="donate-card">
      <h3>{text.DONATE.once_title}</h3>
      <div className="donate-buttons">
        <a
          className="donate-button"
          href={PAYPAL_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FontAwesomeIcon icon={faPaypal} className="donate-paypal-icon" />
          {text.DONATE.paypal}
        </a>
        <a
          className="donate-button"
          href={KOFI_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            className="donate-kofi-icon"
            src={`${import.meta.env.PUBLIC_URL ?? ""}/assets/svgs/ko-fi.svg`}
            alt=""
            width={20}
            height={20}
          />
          {text.DONATE.kofi}
        </a>
      </div>
      <Bitcoin />
    </div>
  );
}

/** Monthly card next to the one-time card. */
function DonateOptions({ source }: { source: string }) {
  return (
    <div className="donate-options">
      <MonthlyCard source={source} />
      <OnceCard />
    </div>
  );
}

export default DonateOptions;
