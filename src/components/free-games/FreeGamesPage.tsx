import "../extensions/shared/ExtensionPage.css";
import "./FreeGames.css";
import React, { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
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

function joinNames(names: string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function FreeGamesPage() {
  const { text } = useLanguage();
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
    { id: "games", icon: faGamepad, text: "Free now" },
    ...(upcoming.length > 0
      ? [{ id: "next", icon: faHourglassHalf, text: "Coming next" }]
      : []),
    ...(giveaways.length > 0
      ? [{ id: "giveaways", icon: faGift, text: "Giveaways" }]
      : []),
    { id: "claimer", icon: faWandMagicSparkles, text: "Claim automatically" },
    { id: "about-list", icon: faCircleInfo, text: "About this list" },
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
      {free.length > 0 && (
        <JsonLd data={freeGamesList("Free games right now", free)} />
      )}
      <div className="App">
        <SidebarMenu classes="SidebarMenu" sections={sections} />
        <main className="Content extension-page free-games-page">
          <Header
            title={{ text: "Free games right now", class: "md-text" }}
            tagline={
              <p className="header-byline">
                {parseWithInternalLinks(text.HEADER.byline)}
              </p>
            }
            links={headerLinks}
            image={{ src: `${IMAGES_URL}/claimer.webp`, alt: "" }}
          />

          <section id="games">
            <p className="ext-lead">
              Games you can keep for free on Epic Games, Steam, GOG, itch.io and
              other stores, in one list. Keys that other sites give away are in
              their own section. The list updates twice a day.
            </p>
            <h2>Free now</h2>
            {data && (
              <p className="fg-updated">
                Updated {formatMoment(data.updatedAt, timeZone)}
              </p>
            )}
            {data && data.failedSources.length > 0 && (
              <p className="fg-notice" role="status">
                The last update couldn&apos;t read{" "}
                {joinNames(data.failedSources)}, so some games may be missing.
              </p>
            )}
            {data && isStale(data.updatedAt, now) && (
              <p className="fg-notice" role="status">
                This list hasn&apos;t updated since{" "}
                {formatMoment(data.updatedAt, timeZone)}. Some games may have
                ended.
              </p>
            )}
            {filters.length > 1 && (
              <div
                className="fg-filters"
                role="group"
                aria-label="Show games from one store"
              >
                <button
                  type="button"
                  aria-pressed={store === null}
                  onClick={() => setSelectedStore(null)}
                >
                  All ({free.length})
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
              <p>
                {data
                  ? "No games are free right now. Check back after the next update."
                  : "The list couldn't be loaded. Please try again later."}
              </p>
            )}
          </section>

          {upcoming.length > 0 && (
            <section id="next">
              <h2>Coming next</h2>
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
              <h2>Giveaways</h2>
              <p>
                Other sites give away keys for these games. You usually sign in
                on that site to get one, and the keys can run out before the
                last day.
              </p>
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
            <h2>Claim them automatically</h2>
            <p>
              Free Game Claimer is my free, open-source browser extension. It
              checks Epic Games, Steam, GOG, IndieGala and Prime Gaming on a
              schedule and claims their free games with the store accounts
              you&apos;re already signed in to. It doesn&apos;t claim games from
              itch.io, STOVE or giveaway sites.
            </p>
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
              <RouterLink to={FREE_GAME_CLAIMER.page}>How it works</RouterLink>
            </p>
          </section>

          <section id="about-list">
            <h2>About this list</h2>
            <p>
              Epic&apos;s free games come from Epic&apos;s own feed, and
              Steam&apos;s and GOG&apos;s from their stores. Free games on other
              stores and the giveaways come from{" "}
              <a
                href="https://www.gamerpower.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                GamerPower
              </a>
              . A game is under Free now when you claim it on the store itself,
              and under Giveaways when another site hands out its keys. Both
              list only games you keep after you claim them.
            </p>
            <p>
              The list updates twice a day, at about 04:15 and 16:15 UTC, so
              Epic&apos;s new games show up within about an hour of the change.
              Prime Gaming&apos;s games aren&apos;t in the list.
            </p>
            <p>
              Before you confirm an order, check that its total is 0. A store
              can change a price before the list updates.
            </p>
          </section>

          <Contact />
          <Footer />
        </main>
      </div>
    </>
  );
}

export default FreeGamesPage;
