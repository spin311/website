import "../extensions/shared/ExtensionPage.css";
import "./FreeGames.css";
import React, { useEffect, useState } from "react";
import {
  faAddressBook,
  faArrowLeft,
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
import { FREE_GAMES_DATA } from "./freeGamesData";
import GameCard from "./GameCard";
import {
  formatMoment,
  isStale,
  splitIntoSections,
  storeFilters,
} from "./schedule";
import LocalLink from "../local-link/LocalLink";

export const FREE_GAMES_PATH = "/free-games";
// Installs from this page show up as "website / free-games" in the stores' reports.
const UTM = "utm_source=website&utm_medium=free-games";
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
    setClock({ now: Date.now(), timeZone: undefined });
  }, []);
  return clock;
}

function FreeGamesPage() {
  const { text, language, formatHtml } = useLanguage();
  const t = text.FREE_GAMES;
  const data = FREE_GAMES_DATA;
  const { now, timeZone } = useClock(data?.updatedAt);
  const [selectedStore, setSelectedStore] = useState<string | null>(null);

  const { free, upcoming, giveaways } = splitIntoSections(
    data?.games ?? [],
    now,
  );
  const filters = storeFilters(free);
  const store = filters.some((filter) => filter.store === selectedStore)
    ? selectedStore
    : null;
  const shown = store ? free.filter((game) => game.store === store) : free;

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
      {free.length > 0 && <JsonLd data={freeGamesList(t.title, free)} />}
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
            {filters.length > 1 && (
              <div
                className="fg-filters"
                role="group"
                aria-label={t.filter_label}
              >
                <button
                  type="button"
                  aria-pressed={store === null}
                  onClick={() => setSelectedStore(null)}
                >
                  {t.filter_all.replace("{count}", String(free.length))}
                </button>
                {filters.map((filter) => (
                  <button
                    key={filter.store}
                    type="button"
                    aria-pressed={store === filter.store}
                    onClick={() => setSelectedStore(filter.store)}
                  >
                    {filter.store} ({filter.count})
                  </button>
                ))}
              </div>
            )}
            {shown.length > 0 ? (
              <ul className="fg-grid">
                {shown.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    state="now"
                    timeZone={timeZone}
                  />
                ))}
              </ul>
            ) : (
              <p>{data ? t.empty : t.load_error}</p>
            )}
          </section>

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
          </section>

          <Contact />
          <Footer />
        </main>
      </div>
    </>
  );
}

export default FreeGamesPage;
