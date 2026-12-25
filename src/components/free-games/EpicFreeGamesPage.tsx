import "../extensions/shared/ExtensionPage.css";
import "./FreeGames.css";
import React from "react";
import {
  faAddressBook,
  faArrowLeft,
  faCircleInfo,
  faGamepad,
  faHourglassHalf,
  faHouse,
  faMobileScreen,
  faPuzzlePiece,
} from "@fortawesome/free-solid-svg-icons";

import { useLanguage } from "../../context/LanguageContext";
import { IMAGES_URL } from "../../helpers/images";
import { parseWithInternalLinks } from "../../helpers/parseInternalLinks";
import JsonLd from "../../seo/JsonLd";
import RouteMeta from "../../seo/RouteMeta";
import { freeGamesList } from "../../seo/structuredData";
import { Section } from "../../types/ComponentTypes";
import Contact from "../footer/contact/Contact";
import Footer from "../footer/Footer";
import Header from "../header/Header";
import LocalLink from "../local-link/LocalLink";
import SidebarMenu from "../sidebar-menu/SidebarMenu";
import SponsorSection from "../sponsors/SponsorSection";
import { claimerHeaderLinks } from "./claimerLinks";
import ClaimerSection from "./ClaimerSection";
import { epicSections } from "./epicGames";
import { FREE_GAMES_DATA } from "./freeGamesData";
import GameGrid from "./GameGrid";
import ListStatus from "./ListStatus";
import OfferList from "./OfferList";
import { formatDay } from "./schedule";
import { useClock } from "./useClock";

const PATH = "/free-games/epic";
const UTM_MEDIUM = "free-games-epic";

function EpicFreeGamesPage() {
  const { text, language, formatHtml } = useLanguage();
  const t = text.FREE_GAMES;
  const epic = text.FREE_GAMES_EPIC;
  const data = FREE_GAMES_DATA;
  const clock = useClock(data?.updatedAt);
  const { free, phones, upcoming, past } = epicSections(
    data?.games ?? [],
    data?.past ?? [],
    clock.now,
  );
  const current = [...free, ...phones];

  const sections: Section[] = [
    {
      id: "back",
      icon: faArrowLeft,
      text: text.GENERAL.back,
      link: true,
      href: "/free-games",
    },
    { id: "home", icon: faHouse, text: text.GENERAL.home },
    { id: "games", icon: faGamepad, text: t.nav_free },
    ...(upcoming.length > 0
      ? [{ id: "next", icon: faHourglassHalf, text: t.nav_next }]
      : []),
    ...(phones.length > 0
      ? [{ id: "phones", icon: faMobileScreen, text: epic.nav_phones }]
      : []),
    { id: "claimer", icon: faPuzzlePiece, text: t.nav_claimer },
    { id: "about-list", icon: faCircleInfo, text: epic.about_title },
    { id: "contact", icon: faAddressBook, text: text.CONTACT.contact },
  ];

  return (
    <>
      <RouteMeta path={PATH} />
      {current.length > 0 && (
        <JsonLd data={freeGamesList(epic.title, current)} />
      )}
      <div className="App">
        <SidebarMenu classes="SidebarMenu" sections={sections} />
        <main className="Content extension-page free-games-page">
          <Header
            title={{ text: epic.title, class: "md-text" }}
            tagline={
              <p className="header-byline">
                {parseWithInternalLinks(text.HEADER.byline)}
              </p>
            }
            links={claimerHeaderLinks(UTM_MEDIUM, text)}
            image={{ src: `${IMAGES_URL}/claimer.webp`, alt: "" }}
          />

          <section id="games">
            <p className="ext-lead">{epic.lead}</p>
            <h2>{t.nav_free}</h2>
            {data && <ListStatus data={data} clock={clock} />}
            {free.length > 0 && (
              <GameGrid games={free} state="now" clock={clock} />
            )}
            {!data && <p>{t.load_error}</p>}
            {data && free.length === 0 && <p>{epic.empty}</p>}
            <p>
              <LocalLink to="/free-games">{epic.all_stores}</LocalLink>
            </p>
          </section>

          {upcoming.length > 0 && (
            <section id="next">
              <h2>{t.nav_next}</h2>
              <GameGrid games={upcoming} state="next" clock={clock} />
            </section>
          )}

          <SponsorSection />

          {phones.length > 0 && (
            <section id="phones">
              <h2>{epic.nav_phones}</h2>
              <p>{epic.phones_text}</p>
              <GameGrid games={phones} state="now" clock={clock} />
            </section>
          )}

          {past.length > 0 && (
            <section id="ended">
              <h2>{t.past_title}</h2>
              <OfferList
                offers={past}
                endText={(endsAt) =>
                  t.ended.replace("{date}", formatDay(endsAt, language))
                }
              />
            </section>
          )}

          <ClaimerSection medium={UTM_MEDIUM} />

          <section id="about-list">
            <h2>{epic.about_title}</h2>
            <p>{epic.about1}</p>
            <p>{epic.about2}</p>
            <p>{formatHtml(epic.about3)}</p>
            <p>{t.about3}</p>
          </section>

          <Contact />
          <Footer />
        </main>
      </div>
    </>
  );
}

export default EpicFreeGamesPage;
