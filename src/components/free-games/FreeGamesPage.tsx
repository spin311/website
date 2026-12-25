import "../extensions/shared/ExtensionPage.css";
import "./FreeGames.css";
import React, { useRef } from "react";
import { Helmet } from "react-helmet";
import {
  faAddressBook,
  faArrowLeft,
  faCircleInfo,
  faEnvelope,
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
import { applyControls, availableControls, DEFAULT_CONTROLS } from "./controls";
import { FREE_GAMES_DATA } from "./freeGamesData";
import DlcSection from "./DlcSection";
import GameGrid from "./GameGrid";
import ListControls from "./ListControls";
import OfferList from "./OfferList";
import {
  formatDay,
  formatMoment,
  gameState,
  isStale,
  splitIntoSections,
} from "./schedule";
import { useClock } from "./useClock";
import { useControls } from "./useControls";
import LocalLink from "../local-link/LocalLink";
import EmailSignUp from "../email-list/EmailSignUp";

export const FREE_GAMES_PATH = "/free-games";
// Installs from this page show up as "website / free-games" in the stores' reports.
const UTM = "utm_source=website&utm_medium=free-games";
// Written next to the page by scripts/free-games/fetch.mjs
const RSS_URL = "https://svitspindler.com/free-games.xml";
const withUtm = (url: string) => `${url.split("?")[0]}?${UTM}`;

function FreeGamesPage() {
  const { text, language, formatHtml } = useLanguage();
  const t = text.FREE_GAMES;
  const data = FREE_GAMES_DATA;
  const clock = useClock(data?.updatedAt);
  const { now, timeZone } = clock;
  const [chosen, changeControls] = useControls();
  const searchInput = useRef<HTMLInputElement>(null);

  const all = splitIntoSections(data?.games ?? [], now);
  const available = [...all.free, ...all.upcoming, ...all.giveaways];
  const controls = availableControls(chosen, available);
  const free = applyControls(all.free, controls);
  const upcoming = applyControls(all.upcoming, controls);
  const giveaways = applyControls(all.giveaways, controls);
  const shownCount = free.length + upcoming.length + giveaways.length;
  const clearFilters = () => {
    changeControls({ ...DEFAULT_CONTROLS, sort: controls.sort });
    // The button that had the focus goes away
    searchInput.current?.focus();
  };
  const dlc = (data?.extras ?? []).filter(
    (item) => gameState(item, now) === "now",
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
    ...(dlc.length > 0
      ? [{ id: "extras", icon: faPlus, text: t.nav_extras }]
      : []),
    { id: "email", icon: faEnvelope, text: text.EMAIL_LIST.title },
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
                searchLabel={t.search_label}
                searchRef={searchInput}
              />
            )}
            <p className="fg-hidden" role="status">
              {t.games_shown.replace("{count}", String(shownCount))}
            </p>
            {free.length > 0 && (
              <GameGrid games={free} state="now" clock={clock} />
            )}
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
              <GameGrid games={upcoming} state="next" clock={clock} />
            </section>
          )}

          {giveaways.length > 0 && (
            <section id="giveaways">
              <h2>{t.nav_giveaways}</h2>
              <p>{t.giveaways_text}</p>
              <GameGrid games={giveaways} state="now" clock={clock} />
            </section>
          )}

          {dlc.length > 0 && (
            <DlcSection
              dlc={dlc}
              hidden={controls.hidden}
              onHiddenChange={(hidden) => changeControls({ hidden })}
              clock={clock}
            />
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

          <section id="email">
            <h2>{text.EMAIL_LIST.title}</h2>
            <p>{text.EMAIL_LIST.lead}</p>
            <EmailSignUp />
          </section>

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
