import React, { ReactNode, useId } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHeart } from "@fortawesome/free-solid-svg-icons";
import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub";
import { faPaypal } from "@fortawesome/free-brands-svg-icons/faPaypal";
import { faPix } from "@fortawesome/free-brands-svg-icons/faPix";

import { useLanguage } from "../../../context/LanguageContext";
import { parseWithInternalLinks } from "../../../helpers/parseInternalLinks";
import {
  githubSponsorsUrl,
  KOFI_URL,
  PAYPAL_URL,
  pixUrl,
  SponsorFrequency,
} from "../extensionInfo";
import { DonateMethod, donateLayout } from "./donateLayout";
import Bitcoin from "./bitcoin/Bitcoin";

// Mirrors the monthly tiers on github.com/sponsors/spin311: update both together.
const TIER_KEYS = ["tier1", "tier2", "tier3", "tier4"];

type DonateLinkProps = {
  href: string;
  /** The filled pink style, for the first option in a card. */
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

type MethodLinkProps = {
  method: DonateMethod;
  frequency: SponsorFrequency;
  source: string;
  isPreferred: boolean;
  describedBy: string;
};

/** One way to give, as a button. */
function MethodLink({
  method,
  frequency,
  source,
  isPreferred,
  describedBy,
}: MethodLinkProps) {
  const { text } = useLanguage();
  switch (method) {
    case "github":
      return (
        <DonateLink
          href={githubSponsorsUrl(source, frequency)}
          isPreferred={isPreferred}
          describedBy={describedBy}
        >
          <FontAwesomeIcon icon={faGithub} />
          {text.DONATE.sponsors_button}
        </DonateLink>
      );
    case "paypal":
      return (
        <DonateLink
          href={PAYPAL_URL}
          isPreferred={isPreferred}
          describedBy={describedBy}
        >
          <FontAwesomeIcon icon={faPaypal} className="donate-paypal-icon" />
          {text.DONATE.paypal}
        </DonateLink>
      );
    case "kofi":
      return (
        <DonateLink
          href={KOFI_URL}
          isPreferred={isPreferred}
          describedBy={describedBy}
        >
          <img
            className="donate-kofi-icon"
            src={`${import.meta.env.PUBLIC_URL ?? ""}/assets/svgs/ko-fi.svg`}
            alt=""
            width={20}
            height={20}
          />
          {text.DONATE.kofi}
        </DonateLink>
      );
    case "pix":
      return (
        <DonateLink
          href={pixUrl(source)}
          isPreferred={isPreferred}
          describedBy={describedBy}
        >
          <FontAwesomeIcon icon={faPix} />
          {text.DONATE.pix}
        </DonateLink>
      );
  }
}

/** Monthly card: the language's order (GitHub Sponsors first, except in Chinese). */
function MonthlyCard({ source }: { source: string }) {
  const { text, language } = useLanguage();
  const headingId = useId();
  const paypalNoteId = useId();
  const { monthly } = donateLayout(language);
  return (
    <div className="donate-card donate-sponsors">
      <h3 id={headingId}>
        <FontAwesomeIcon icon={faHeart} className="donate-heart" />
        {text.DONATE.monthly_title}
      </h3>
      <p>{text.DONATE.monthly_text}</p>
      <div className="donate-buttons">
        {monthly.map((method, index) => (
          <MethodLink
            key={method}
            method={method}
            frequency="monthly"
            source={source}
            isPreferred={index === 0}
            describedBy={
              method === "paypal" ? `${headingId} ${paypalNoteId}` : headingId
            }
          />
        ))}
      </div>
      <p id={paypalNoteId} className="donate-small">
        {text.DONATE.paypal_monthly_note}
      </p>
    </div>
  );
}

/** One-time card: the language's order (Pix first in Brazilian Portuguese), then Bitcoin. */
function OnceCard({ source }: { source: string }) {
  const { text, language } = useLanguage();
  const headingId = useId();
  const noteId = useId();
  const { once, onceNoteKey } = donateLayout(language);
  const describedBy = onceNoteKey ? `${headingId} ${noteId}` : headingId;
  return (
    <div className="donate-card">
      <h3 id={headingId}>{text.DONATE.once_title}</h3>
      <p>{text.DONATE.once_text}</p>
      <div className="donate-buttons">
        {once.map((method, index) => (
          <MethodLink
            key={method}
            method={method}
            frequency="one-time"
            source={source}
            isPreferred={index === 0}
            describedBy={describedBy}
          />
        ))}
      </div>
      {onceNoteKey && (
        <p id={noteId} className="donate-small">
          {text.DONATE[onceNoteKey]}
        </p>
      )}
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

/** Why GitHub comes first (where it does), the monthly and one-time cards, then the monthly perks. */
function DonateOptions({ source }: { source: string }) {
  const { text, language } = useLanguage();
  const { showGithubPreferred } = donateLayout(language);
  return (
    <>
      {showGithubPreferred && (
        <p className="donate-preferred">{text.DONATE.github_preferred}</p>
      )}
      <div className="donate-options">
        <MonthlyCard source={source} />
        <OnceCard source={source} />
      </div>
      <Perks />
    </>
  );
}

export default DonateOptions;
