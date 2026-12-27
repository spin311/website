import "./SponsorSection.css";
import React, { useEffect, useState } from "react";

import { useLanguage } from "../../context/LanguageContext";
import { IMAGES_URL } from "../../helpers/images";
import LocalLink from "../local-link/LocalLink";
import { orderForDay, Sponsor, SPONSORS } from "./sponsors";

const LOGO_WIDTH = 240;
const LOGO_HEIGHT = 64;

function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  const { language } = useLanguage();
  const logos = [
    { file: sponsor.logo, className: "sponsor-logo-light" },
    { file: sponsor.logoDark, className: "sponsor-logo-dark" },
  ];

  return (
    <li>
      <a
        className="sponsor-card"
        href={sponsor.url}
        target="_blank"
        rel="sponsored noopener noreferrer"
      >
        <span className="sponsor-logo">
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
        </span>
        <span className="sponsor-name">{sponsor.name}</span>
        {sponsor.line[language] ? (
          <span>{sponsor.line[language]}</span>
        ) : (
          <span lang="en">{sponsor.line.en}</span>
        )}
      </a>
    </li>
  );
}

/** The paid places, labelled as such. Every sponsor's card has the same size. */
function SponsorSection() {
  const { text } = useLanguage();
  // The day's order is set after mount, so the hydrated HTML matches the prerender.
  const [sponsors, setSponsors] = useState(SPONSORS);
  useEffect(() => setSponsors(orderForDay(SPONSORS, Date.now())), []);
  if (sponsors.length === 0) {
    return null;
  }

  return (
    <section id="sponsors">
      <h2>{text.DONATE.sponsor_title}</h2>
      <ul className="sponsor-cards">
        {sponsors.map((sponsor) => (
          <SponsorCard key={sponsor.name} sponsor={sponsor} />
        ))}
      </ul>
      <p className="sponsor-note">
        {text.DONATE.sponsor_note}{" "}
        <LocalLink to="/sponsors">{text.GENERAL.sponsorship}</LocalLink>
      </p>
    </section>
  );
}

export default SponsorSection;
