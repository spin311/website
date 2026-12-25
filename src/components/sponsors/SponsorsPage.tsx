import "../extensions/donate/Donate.css";
import "./SponsorsPage.css";
import React from "react";

import useExtensionUsers from "../../hooks/useExtensionUsers";
import RouteMeta from "../../seo/RouteMeta";
import { Language } from "../../types/enums";
import BackArrow from "../back-arrow/BackArrow";
import {
  ExtensionInfo,
  FREE_GAME_CLAIMER,
  githubSponsorsUrl,
  PROLIFIC_STUDIES_NOTIFIER,
  SEARCH_AUTOMATIC_REWARDS,
} from "../extensions/extensionInfo";
import { formatUsers } from "../extensions/shared/ExtensionFacts";
import Footer from "../footer/Footer";
import LocalLink from "../local-link/LocalLink";
import { OPEN_SPONSOR_PLACES, PERSONAL_TIERS, REACH } from "./sponsorOffer";
import { MAX_SPONSORS } from "./sponsors";

const SPONSORS_URL = githubSponsorsUrl("website-sponsors");
const README_SPONSORS_URL = `${FREE_GAME_CLAIMER.githubUrl}#sponsors`;

const format = (value: number) => formatUsers(value, Language.ENGLISH);

function useUsers({ chromeId, fallbackUsers }: ExtensionInfo): number {
  return useExtensionUsers(chromeId, fallbackUsers);
}

/**
 * /sponsors: what a company gets for sponsoring, and the numbers behind it. English only:
 * it is written for companies, and the tiers on GitHub are in English too.
 */
function SponsorsPage() {
  const rows = [
    {
      extension: FREE_GAME_CLAIMER,
      audience: "PC players who collect free games",
      users: useUsers(FREE_GAME_CLAIMER),
      views: REACH.views.freeGameClaimer,
    },
    {
      extension: SEARCH_AUTOMATIC_REWARDS,
      audience: "Microsoft Rewards users",
      users: useUsers(SEARCH_AUTOMATIC_REWARDS),
      views: REACH.views.searchAutomaticRewards,
    },
    {
      extension: PROLIFIC_STUDIES_NOTIFIER,
      audience: "People who take part in paid research",
      users: useUsers(PROLIFIC_STUDIES_NOTIFIER),
      views: REACH.views.prolificStudiesNotifier,
    },
  ];

  return (
    <>
      <RouteMeta path="/sponsors" />
      <BackArrow />
      <main className="donate-page sponsors-page" lang="en">
        <h1>Sponsor my extensions</h1>
        <p className="donate-page-lead">
          I make three free, open-source browser extensions. A sponsor pays $100
          a month and gets a marked place in the README of all three and on this
          website.
        </p>

        <section className="donate-card">
          <h2>Sponsor, $100 a month</h2>
          <p>For an app, game, tool or company.</p>
          <ul className="sponsors-list">
            <li>
              Your logo, one line and one link at the top of the Sponsors
              section in all three READMEs, marked &ldquo;Sponsor&rdquo;.
            </li>
            <li>
              The same line in the notes of every GitHub release, and in its
              Ko-fi post, while you sponsor.
            </li>
            <li>
              The same logo, line and link on my{" "}
              <LocalLink to="/free-games">free games page</LocalLink>, under the
              games that are free now, and on the{" "}
              <LocalLink to="/donate">donate page</LocalLink>.
            </li>
            <li>
              At most {MAX_SPONSORS} sponsors at a time. On this website every
              card has the same size and the order changes every day.
            </li>
          </ul>
          <p>
            {OPEN_SPONSOR_PLACES === 0
              ? "All places are taken right now. Write to me if you want the next one."
              : `${OPEN_SPONSOR_PLACES} of ${MAX_SPONSORS} places ${OPEN_SPONSOR_PLACES === 1 ? "is" : "are"} free.`}{" "}
            <a
              href={README_SPONSORS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              See how it looks in the README
            </a>
            .
          </p>
          <div className="sponsors-actions">
            <LocalLink
              to="/contact"
              className="donate-button donate-button-sponsor"
            >
              Ask about sponsoring
            </LocalLink>
            <a
              className="donate-button"
              href={SPONSORS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              See it on GitHub Sponsors
            </a>
          </div>
        </section>

        <h2>The numbers</h2>
        <table className="sponsors-table">
          <thead>
            <tr>
              <th scope="col">Extension</th>
              <th scope="col">Chrome users</th>
              <th scope="col">GitHub page views in 7 days</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ extension, audience, users, views }) => (
              <tr key={extension.page}>
                <th scope="row">
                  <LocalLink to={extension.page}>{extension.name}</LocalLink>
                  <span>{audience}</span>
                </th>
                <td>{format(users)}+</td>
                <td>{format(views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="sponsors-list">
          <li>
            The page views are for the whole repository, {REACH.period}. The
            README is its front page, and the Sponsors section is in its lower
            half, so not every visitor sees it.
          </li>
          <li>
            The extensions never show sponsors. The user counts tell you who the
            projects are for, not how many people will see your logo.
          </li>
          <li>
            The three repositories have {format(REACH.stars)} stars (
            {REACH.checked}).
          </li>
          <li>
            Google search sent {format(REACH.googleClicks)} clicks to this
            website in the same 7 days. The free games page opened on 18
            December and got {format(REACH.freeGamesPage.googleClicks)} clicks
            from Google from {REACH.freeGamesPage.period}.
          </li>
          <li>
            I don&rsquo;t count clicks on your link, because the site has no
            tracking. Put a UTM tag in it and your store&rsquo;s report shows
            the visits. I can&rsquo;t promise a number of views or clicks.
          </li>
          <li>
            These are December numbers. Epic gives away a game every day until 7
            January, so expect fewer visitors after that.
          </li>
        </ul>

        <h2>How it works</h2>
        <ol className="sponsors-list">
          <li>
            Write to me through the{" "}
            <LocalLink to="/contact">contact form</LocalLink> and say what you
            want to show. I look at every sponsor before saying yes.
          </li>
          <li>
            You pay $100 through GitHub Sponsors, every month or once for one
            month.
          </li>
          <li>
            You send a logo (SVG or PNG), one line of up to about 90 characters
            and one link. It is in the READMEs and on the website within a few
            days.
          </li>
          <li>The place ends when the sponsorship does.</li>
        </ol>

        <h2>What I don&rsquo;t accept</h2>
        <p>
          Gambling, skin trading, crypto, &ldquo;earn money&rdquo; and survey
          sites, key resellers, account or review sellers, and anything against
          the browser stores&rsquo; rules.
        </p>

        <h2>For people</h2>
        <p>These tiers are for people, not products.</p>
        <ul className="donate-tiers sponsors-tiers">
          {PERSONAL_TIERS.map(({ price, name, gets }) => (
            <li key={name}>
              <span className="donate-tier-price">
                {name}, {price}
              </span>
              {gets}
            </li>
          ))}
        </ul>
        <p>
          You can also give any amount on the{" "}
          <LocalLink to="/donate">donate page</LocalLink>.
        </p>
      </main>
      <Footer />
    </>
  );
}

export default SponsorsPage;
