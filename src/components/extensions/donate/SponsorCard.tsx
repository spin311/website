import React from "react";

import { useLanguage } from "../../../context/LanguageContext";
import { IMAGES_URL } from "../../../helpers/images";
import { Sponsor } from "./sponsor";

const LOGO_WIDTH = 240;
const LOGO_HEIGHT = 64;

/** The paid placement on /donate, labelled as one. */
function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  const { text, language } = useLanguage();
  const logos = [
    { file: sponsor.logo, className: "donate-sponsor-logo-light" },
    { file: sponsor.logoDark, className: "donate-sponsor-logo-dark" },
  ];

  return (
    <section>
      <h2>{text.DONATE.sponsor_title}</h2>
      <a
        className="donate-sponsor-card"
        href={sponsor.url}
        target="_blank"
        rel="sponsored noopener noreferrer"
      >
        {logos.map(({ file, className }) => (
          <img
            key={file}
            className={className}
            src={`${IMAGES_URL}/${file}`}
            alt=""
            width={LOGO_WIDTH}
            height={LOGO_HEIGHT}
            loading="lazy"
          />
        ))}
        <span>
          <span className="donate-project-name">{sponsor.name}</span>
          {sponsor.line[language] ? (
            <span>{sponsor.line[language]}</span>
          ) : (
            <span lang="en">{sponsor.line.en}</span>
          )}
        </span>
      </a>
      <p className="donate-small">
        {text.DONATE.sponsor_note.replace("{name}", sponsor.name)}
      </p>
    </section>
  );
}

export default SponsorCard;
