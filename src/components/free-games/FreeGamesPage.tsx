import "../extensions/shared/ExtensionPage.css";
import "./FreeGames.css";
import React, { useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet";
import {
  faAddressBook,
  faArrowLeft,
  faCircleInfo,
  faGamepad,
  faGift,
  faHourglassHalf,
  faHouse,
  faPlus,
  faPuzzlePiece,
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
import {
  applyControls,
  DEFAULT_CONTROLS,
  devicesIn,
  matchesQuery,
  tagsIn,
} from "./controls";
import { FREE_GAMES_DATA } from "./freeGamesData";
import GameCard from "./GameCard";
import ListControls from "./ListControls";
import OfferList from "./OfferList";
import {
  formatDay,
  formatMoment,
  type GameState,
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
// The rest of the DLC opens with a button: there can be 80
const FIRST_EXTRAS = 8;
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
  const searchInput = useRef<HTMLInputElement>(null);
  const [showsAllExtras, setShowsAllExtras] = useState(false);

  const all = splitIntoSections(data?.games ?? [], now);
  const available = [...all.free, ...all.upcoming, ...all.giveaways];
  // A choice from an old link can name a store, device or tag with no games today
  const controls = {
    ...chosen,
    stores: storeFilters(available)
      .map(({ store }) => store)
      .filter((store) => chosen.stores.includes(store)),
    devices: devicesIn(available).filter((device) =>
      chosen.devices.includes(device),
    ),
    tags: tagsIn(available)
      .map(({ tag }) => tag)
      .filter((tag) => chosen.tags.includes(tag)),
  };
  const free = applyControls(all.free, controls);
  const upcoming = applyControls(all.upcoming, controls);
  const giveaways = applyControls(all.giveaways, controls);
  const shownCount = free.length + upcoming.length + giveaways.length;
  const clearFilters = () => {
    changeControls({ ...DEFAULT_CONTROLS, sort: controls.sort });
    // The button that had the focus goes away
    searchInput.current?.focus();
  };
  const extras = (data?.extras ?? []).filter(({ title }) =>
    matchesQuery(title, controls.query),
  );
  const shownExtras = showsAllExtras ? extras : extras.slice(0, FIRST_EXTRAS);

  const cards = (games: FreeGame[], state: GameState) => (
    <ul className="fg-grid">
      {games.map((game) => (
        <GameCard
          key={game.id}
          game={game}
          state={state}
          timeZone={timeZone}
          now={timeZone || state !== "now" ? undefined : now}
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
    ...(upcoming.length > 0
      ? [{ id: "next", icon: faHourglassHalf, text: t.nav_next }]
      : []),
    ...(giveaways.length > 0
      ? [{ id: "giveaways", icon: faGift, text: t.nav_giveaways }]
      : []),
    ...(extras.length > 0
      ? [{ id: "extras", icon: faPlus, text: t.nav_extras }]
      : []),
    { id: "claimer", icon: faPuzzlePiece, text: t.nav_claimer },
    { id: "about-list", icon: faCircleInfo, text: t.nav_about },
    { id: "contact", icon: faAddressBook, text: text.CONTACT.contact },
  ];
  const headerLinks: Link[] = [
    {
      href: FREE_GAME_CLAIMER.page,
      text: FREE_GAME_CLAIMER.name,
      icon: faGamepad,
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
      {all.free.length > 0 && (
        <JsonLd data={freeGamesList(t.title, all.free)} />
      )}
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
            <h2>{t.nav_free}</h2>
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
            {available.length > 0 && (
              <ListControls
                games={available}
                controls={controls}
                onChange={changeControls}
                searchRef={searchInput}
              />
            )}
            <p className="fg-hidden" role="status">
              {t.games_shown.replace("{count}", String(shownCount))}
            </p>
            {free.length > 0 && cards(free, "now")}
            {!data && <p>{t.load_error}</p>}
            {data && all.free.length === 0 && <p>{t.empty}</p>}
            {all.free.length > 0 && free.length === 0 && (
              <div className="fg-empty">
                {shownCount === 0 && <p>{t.filter_empty}</p>}
                <button
                  type="button"
                  className="fg-secondary"
                  onClick={clearFilters}
                >
                  {t.clear_filters}
                </button>
              </div>
            )}
          </section>

          {upcoming.length > 0 && (
            <section id="next">
              <h2>{t.nav_next}</h2>
              {cards(upcoming, "next")}
            </section>
          )}

          {giveaways.length > 0 && (
            <section id="giveaways">
              <h2>{t.nav_giveaways}</h2>
              <p>{t.giveaways_text}</p>
              {cards(giveaways, "now")}
            </section>
          )}

          {extras.length > 0 && (
            <section id="extras">
              <h2>{t.extras_title}</h2>
              <OfferList
                offers={shownExtras}
                action={t.claim}
                endText={(endsAt) =>
                  endsAt
                    ? t.until.replace("{date}", formatDay(endsAt, language))
                    : t.no_end_date
                }
              />
              {extras.length > FIRST_EXTRAS && (
                <button
                  type="button"
                  className="fg-secondary"
                  aria-expanded={showsAllExtras}
                  onClick={() => setShowsAllExtras(!showsAllExtras)}
                >
                  {showsAllExtras
                    ? t.extras_fewer
                    : t.extras_all.replace("{count}", String(extras.length))}
                </button>
              )}
            </section>
          )}

          {data && data.past.length > 0 && (
            <section id="ended">
              <h2>{t.past_title}</h2>
              <OfferList
                offers={data.past}
                endText={(endsAt) =>
                  endsAt
                    ? t.ended.replace("{date}", formatDay(endsAt, language))
                    : ""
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
            <p>{t.about_labels}</p>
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
