import "./Donate.css";
import React, { useEffect, useState } from "react";
import RouteMeta from "../../../seo/RouteMeta";
import { useLocation, useSearchParams } from "react-router-dom";

import { useLanguage } from "../../../context/LanguageContext";
import useExtensionUsers from "../../../hooks/useExtensionUsers";
import { IMAGES_URL } from "../../../helpers/images";
import { parseWithInternalLinks } from "../../../helpers/parseInternalLinks";
import BackArrow from "../../back-arrow/BackArrow";
import LocalLink from "../../local-link/LocalLink";
import SponsorSection from "../../sponsors/SponsorSection";
import { SPONSORS } from "../../sponsors/sponsors";
import { formatUsers } from "../shared/ExtensionFacts";
import TranslatedList, { numberedKeys } from "../shared/TranslatedList";
import {
  DEFAULT_DONATE_SOURCE,
  ExtensionInfo,
  FREE_GAME_CLAIMER,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
  sanitizeDonateSource,
} from "../extensionInfo";
import DonateOptions from "./DonateOptions";

type SupportedProject = {
  extension: ExtensionInfo;
  icon: string;
  descriptionKey: string;
  users: number;
};

/** /donate: what the donations pay for, then the ways to donate. */
function DonatePage() {
  const { text, language } = useLanguage();
  // Any non-empty `thanks` value counts. The prerendered HTML has no query string, so
  // index.tsx skips hydration when it is set (canHydratePrerenderedHtml): no mismatch.
  const [searchParams] = useSearchParams();
  const showThanks = Boolean(searchParams.get("thanks"));
  // Read after mount so the hydrated HTML matches the prerender (which has no query string).
  const { search } = useLocation();
  const [source, setSource] = useState(DEFAULT_DONATE_SOURCE);
  useEffect(() => {
    setSource(sanitizeDonateSource(new URLSearchParams(search).get("src")));
  }, [search]);
  const projects: SupportedProject[] = [
    {
      extension: SEARCH_AUTOMATIC_REWARDS,
      icon: "microsoft.webp",
      descriptionKey: "project_sar",
      users: useExtensionUsers(
        SEARCH_AUTOMATIC_REWARDS.chromeId,
        SEARCH_AUTOMATIC_REWARDS.fallbackUsers,
      ),
    },
    {
      extension: FREE_GAME_CLAIMER,
      icon: "claimer.webp",
      descriptionKey: "project_fgc",
      users: useExtensionUsers(
        FREE_GAME_CLAIMER.chromeId,
        FREE_GAME_CLAIMER.fallbackUsers,
      ),
    },
    {
      extension: PROLIFIC_STUDIES_NOTIFIER,
      icon: "prolific.webp",
      descriptionKey: "project_psn",
      users: useExtensionUsers(
        PROLIFIC_STUDIES_NOTIFIER.chromeId,
        PROLIFIC_STUDIES_NOTIFIER.fallbackUsers,
      ),
    },
  ];
  const totalUsers = projects.reduce((sum, project) => sum + project.users, 0);

  return (
    <>
      <RouteMeta path="/donate" />
      <BackArrow />
      <main className="donate-page">
        {showThanks && (
          <section className="donate-thanks" role="status">
            {/* Not a heading: it sits above the page's h1, and the heading order should start there */}
            <p className="donate-thanks-title">{text.DONATE.thanks_title}</p>
            <p>{text.DONATE.thanks_text}</p>
            <p>{parseWithInternalLinks(text.DONATE.thanks_contact)}</p>
          </section>
        )}
        <h1>{text.DONATE.page_title}</h1>
        <p className="donate-page-lead">
          {text.DONATE.page_lead.replace(
            "{users}",
            formatUsers(totalUsers, language),
          )}
        </p>

        <h2>{text.DONATE.projects_title}</h2>
        <ul className="donate-projects">
          {projects.map(({ extension, icon, descriptionKey, users }) => (
            <li key={extension.page}>
              <LocalLink to={extension.page} className="donate-project">
                <img
                  src={`${IMAGES_URL}/${icon}`}
                  alt=""
                  width={48}
                  height={48}
                />
                <span>
                  <span className="donate-project-name">{extension.name}</span>
                  <span className="donate-project-desc">
                    {text.DONATE[descriptionKey]}
                  </span>
                </span>
                <span className="donate-project-users">
                  {text.DONATE.users.replace(
                    "{users}",
                    formatUsers(users, language),
                  )}
                </span>
              </LocalLink>
            </li>
          ))}
        </ul>
        <p>{text.DONATE.why_text}</p>

        <h2 id="how-to-donate">{text.DONATE.options_title}</h2>
        <DonateOptions source={source} />

        {SPONSORS.length > 0 ? (
          <SponsorSection />
        ) : (
          <p className="donate-small">
            <LocalLink to="/sponsors">{text.GENERAL.sponsorship}</LocalLink>
          </p>
        )}

        <h2>{text.DONATE.help_title}</h2>
        <TranslatedList group="DONATE" keys={numberedKeys("help", 3)} />
      </main>
    </>
  );
}

export default DonatePage;
