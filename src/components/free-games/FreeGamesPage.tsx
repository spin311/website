import "../extensions/shared/ExtensionPage.css";
import "./FreeGames.css";
import React, { useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet";
import {
  faAddressBook,
  faArrowLeft,
  faCalendar,
  faCircleInfo,
  faGamepad,
  faGift,
  faHourglassHalf,
  faHouse,
  faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { faChrome } from "@fortawesome/free-brands-svg-icons/faChrome";
import { faFirefoxBrowser } from "@fortawesome/free-brands-svg-icons/faFirefoxBrowser";

import { useLanguage } from "../../context/LanguageContext";
import { IMAGES_URL } from "../../helpers/images";
import { parseWithInternalLinks } from "../../helpers/parseInternalLinks";
import JsonLd from "../../seo/JsonLd";
import RouteMeta from "../../seo/RouteMeta";
import { freeGamesList } from "../../seo/structuredData";
import { Link, Section } from "../../types/ComponentTypes";
import { FREE_GAME_CLAIMER } from "../extensions/extensionInfo";
import Contact from "../footer/contact/Contact";
import Footer from "../footer/Footer";
import Header from "../header/Header";
import SidebarMenu from "../sidebar-menu/SidebarMenu";
import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { applyControls, devicesIn } from "./controls";
import { FREE_GAMES_DATA } from "./freeGamesData";
import GameCard from "./GameCard";
import ListControls from "./ListControls";
import OfferList from "./OfferList";
import { useOwnedGames } from "./ownedGames";
import {
  formatDay,
  formatMoment,
  isStale,
  splitIntoSections,
  storeFilters,
} from "./schedule";
import { useControls } from "./useControls";
import LocalLink from "../local-link/LocalLink";

export const FREE_GAMES_PATH = "/free-games";
// Installs from this page show up as "website / free-games" in the stores' reports.
const UTM = "utm_source=website&utm_medium=free-games";
// Written next to the page by scripts/free-games/fetch.mjs
const RSS_URL = "https://svitspindler.com/free-games.xml";
const CLOCK_TICK_MS = 60_000;
const withUtm = (url: string) => `${url.split("?")[0]}?${UTM}`;

type Clock = { now: number; timeZone?: string };

/**
 * The prerendered page shows the list as it was at the build, in UTC. In the browser it moves
 * to the visitor's clock and time zone, which hides games that ended since the build.
 */
function useClock(updatedAt: string | undefined): Clock {
  const [clock, setClock] = useState<Clock>({
    now: updatedAt ? Date.parse(updatedAt) : 0,
    timeZone: "UTC",
  });
  useEffect(() => {
    const tick = () => setClock({ now: Date.now(), timeZone: undefined });
    tick();
    const timer = window.setInterval(tick, CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return clock;
}

function FreeGamesPage() {
  const { text, language, formatHtml } = useLanguage();
  const t = text.FREE_GAMES;
  const data = FREE_GAMES_DATA;
  const { now, timeZone } = useClock(data?.updatedAt);
  const [chosen, changeControls] = useControls();
  const { isOwned, toggle } = useOwnedGames();
  const [showsOwned, setShowsOwned] = useState(false);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const openEndedHeading = useRef<HTMLHeadingElement>(null);

  const { free, openEnded, upcoming, giveaways } = splitIntoSections(
    data?.games ?? [],
    now,
  );
  const allFree = [...free, ...openEnded];
  const ownedCount = allFree.filter(isOwned).length;
  const listed = allFree.filter((game) => showsOwned || !isOwned(game));
  // A choice from an old link can name a store or device with no games today
  const controls = {
    ...chosen,
    store: storeFilters(listed).some(({ store }) => store === chosen.store)
      ? chosen.store
      : null,
    device:
      devicesIn(listed).find((device) => device === chosen.device) ?? null,
  };
  const shown = applyControls(listed, controls);
  const shownFree = shown.filter((game) => free.includes(game));
  const shownOpenEnded = shown.filter((game) => openEnded.includes(game));

  const toggleOwned = (game: FreeGame) => {
    toggle(game);
    if (showsOwned) {
      return;
    }
    // The card leaves the list, so the focus moves from its button to the list's heading
    const isLastOpenEnded =
      shownOpenEnded.length === 1 && shownOpenEnded.includes(game);
    const heading =
      openEnded.includes(game) && !isLastOpenEnded
        ? openEndedHeading
        : listHeading;
    heading.current?.focus({ preventScroll: true });
  };
  const freeCards = (games: FreeGame[]) => (
    <ul className="fg-grid">
      {games.map((game) => (
        <GameCard
          key={game.id}
          game={game}
          state="now"
          timeZone={timeZone}
          now={timeZone ? undefined : now}
          owned={{ isOwned: isOwned(game), onToggle: () => toggleOwned(game) }}
        />
      ))}
    </ul>
  );

  const sections: Section[] = [
    {
      id: "back",
      icon: faArrowLeft,
      text: text.GENERAL.back,
      link: true,
      href: "/",
    },
    { id: "home", icon: faHouse, text: text.GENERAL.home },
    { id: "games", icon: faGamepad, text: t.nav_free },
    ...(shownOpenEnded.length > 0
      ? [{ id: "no-end-date", icon: faCalendar, text: t.nav_open_ended }]
      : []),
    ...(upcoming.length > 0
      ? [{ id: "next", icon: faHourglassHalf, text: t.nav_next }]
      : []),
    ...(giveaways.length > 0
      ? [{ id: "giveaways", icon: faGift, text: t.nav_giveaways }]
      : []),
    { id: "claimer", icon: faWandMagicSparkles, text: t.nav_claimer },
    { id: "about-list", icon: faCircleInfo, text: t.nav_about },
    { id: "contact", icon: faAddressBook, text: text.CONTACT.contact },
  ];
  const headerLinks: Link[] = [
    {
      href: FREE_GAME_CLAIMER.page,
      text: FREE_GAME_CLAIMER.name,
      icon: faWandMagicSparkles,
      link: true,
      internal: true,
    },
    {
      href: withUtm(FREE_GAME_CLAIMER.chromeUrl),
      text: text.EXTENSION.add_chrome,
      icon: faChrome,
      link: true,
      internal: false,
    },
    {
      href: withUtm(FREE_GAME_CLAIMER.firefoxUrl),
      text: text.EXTENSION.add_firefox,
      icon: faFirefoxBrowser,
      link: true,
      internal: false,
    },
  ];

  return (
    <>
      <RouteMeta path={FREE_GAMES_PATH} />
      <Helmet>
        <link
          rel="alternate"
          type="application/rss+xml"
          title={t.title}
          href={RSS_URL}
        />
      </Helmet>
      {allFree.length > 0 && <JsonLd data={freeGamesList(t.title, allFree)} />}
      <div className="App">
        <SidebarMenu classes="SidebarMenu" sections={sections} />
        <main className="Content extension-page free-games-page">
          <Header
            title={{ text: t.title, class: "md-text" }}
            tagline={
              <p className="header-byline">
                {parseWithInternalLinks(text.HEADER.byline)}
              </p>
            }
            links={headerLinks}
            image={{ src: `${IMAGES_URL}/claimer.webp`, alt: "" }}
          />

          <section id="games">
            <p className="ext-lead">{t.lead}</p>
            <h2 ref={listHeading} tabIndex={-1}>
              {t.nav_free}
            </h2>
            {data && (
              <p className="fg-updated">
                {t.updated.replace(
                  "{date}",
                  formatMoment(data.updatedAt, language, timeZone),
                )}
              </p>
            )}
            {data && data.failedSources.length > 0 && (
              <p className="fg-notice" role="status">
                {t.failed_sources.replace(
                  "{sources}",
                  data.failedSources.join(", "),
                )}
              </p>
            )}
            {data && isStale(data.updatedAt, now) && (
              <p className="fg-notice" role="status">
                {t.stale.replace(
                  "{date}",
                  formatMoment(data.updatedAt, language, timeZone),
                )}
              </p>
            )}
            {allFree.length > 0 && (
              <ListControls
                games={listed}
                controls={controls}
                onChange={changeControls}
              />
            )}
            {ownedCount > 0 && (
              <label className="fg-show-owned">
                <input
                  type="checkbox"
                  checked={showsOwned}
                  onChange={(event) => setShowsOwned(event.target.checked)}
                />
                {t.show_owned.replace("{count}", String(ownedCount))}
              </label>
            )}
            {shownFree.length > 0 && freeCards(shownFree)}
            {shown.length === 0 && (
              <p>
                {!data && t.load_error}
                {data && (allFree.length > 0 ? t.filter_empty : t.empty)}
              </p>
            )}
          </section>

          {shownOpenEnded.length > 0 && (
            <section id="no-end-date">
              <h2 ref={openEndedHeading} tabIndex={-1}>
                {t.nav_open_ended}
              </h2>
              <p>{t.open_ended_text}</p>
              {freeCards(shownOpenEnded)}
            </section>
          )}

          {upcoming.length > 0 && (
            <section id="next">
              <h2>{t.nav_next}</h2>
              <ul className="fg-grid">
                {upcoming.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    state="next"
                    timeZone={timeZone}
                  />
                ))}
              </ul>
            </section>
          )}

          {giveaways.length > 0 && (
            <section id="giveaways">
              <h2>{t.nav_giveaways}</h2>
              <p>{t.giveaways_text}</p>
              <ul className="fg-grid">
                {giveaways.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    state="now"
                    timeZone={timeZone}
                  />
                ))}
              </ul>
            </section>
          )}

          {data && data.extras.length > 0 && (
            <section id="extras">
              <details>
                <summary>
                  {t.extras_title.replace(
                    "{count}",
                    String(data.extras.length),
                  )}
                </summary>
                <OfferList
                  offers={data.extras}
                  endText={(endsAt) =>
                    t.until.replace("{date}", formatDay(endsAt, language))
                  }
                />
              </details>
            </section>
          )}

          {data && data.past.length > 0 && (
            <section id="ended">
              <h2>{t.past_title}</h2>
              <OfferList
                offers={data.past}
                endText={(endsAt) =>
                  t.ended.replace("{date}", formatDay(endsAt, language))
                }
              />
            </section>
          )}

          <section id="claimer">
            <h2>{t.claimer_title}</h2>
            <p>{t.claimer_text}</p>
            <p className="fg-actions">
              <a
                className="fg-claim"
                href={withUtm(FREE_GAME_CLAIMER.chromeUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {text.EXTENSION.add_chrome}
              </a>
              <a
                className="fg-claim"
                href={withUtm(FREE_GAME_CLAIMER.firefoxUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {text.EXTENSION.add_firefox}
              </a>
              <LocalLink to={FREE_GAME_CLAIMER.page}>
                {t.how_it_works}
              </LocalLink>
            </p>
          </section>

          <section id="about-list">
            <h2>{t.nav_about}</h2>
            <p>{formatHtml(t.about1)}</p>
            <p>{t.about2}</p>
            <p>{t.about3}</p>
            <p>{formatHtml(t.about_prices)}</p>
            <p>{formatHtml(t.about_feeds)}</p>
          </section>

          <Contact />
          <Footer />
        </main>
      </div>
    </>
  );
}

export default FreeGamesPage;
