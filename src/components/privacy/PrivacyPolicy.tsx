import "./PrivacyPolicy.css";
import React from "react";

import BackArrow from "../back-arrow/BackArrow";
import Footer from "../footer/Footer";
import { useLanguage } from "../../context/LanguageContext";
import { parseWithInternalLinks } from "../../helpers/parseInternalLinks";
import RouteMeta from "../../seo/RouteMeta";

/** Sections in reading order; each has `<id>_title` and `<id>_body` in the PRIVACY translations. */
const SECTIONS = [
  "summary",
  "website",
  "contact_form",
  "weekly_email",
  "uninstall",
  "extensions",
  "donations",
  "statistics",
  "sharing",
  "retention",
  "rights",
  "children",
  "changes",
  "reach_me",
] as const;

/** /privacy: what the site, its API and the three extensions collect. Text lives in the PRIVACY translations. */
function PrivacyPolicy() {
  const { text } = useLanguage();
  const privacy = text.PRIVACY;
  return (
    <>
      <RouteMeta path="/privacy" />
      <BackArrow />
      <main className="privacy">
        <h1>{privacy.title}</h1>
        <p className="privacy-updated">{privacy.updated}</p>
        {parseWithInternalLinks(privacy.intro)}
        {SECTIONS.map((id) => (
          <section key={id} aria-labelledby={`privacy-${id}`}>
            <h2 id={`privacy-${id}`}>{privacy[`${id}_title`]}</h2>
            {parseWithInternalLinks(privacy[`${id}_body`])}
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}

export default PrivacyPolicy;
