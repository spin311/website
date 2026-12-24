import React from "react";
import {
  faCircleQuestion,
  faGamepad,
  faLightbulb,
  faListOl,
  faShieldHalved,
  faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";

import { useLanguage } from "../../../context/LanguageContext";
import { isPartialLanguage } from "../../../helpers/languages";
import { IMAGES_URL } from "../../../helpers/images";
import Donate from "../donate/Donate";
import { FREE_GAME_CLAIMER, extensionDonateSource } from "../extensionInfo";
import ExtensionPage, { donateSection } from "../shared/ExtensionPage";
import ExtensionFacts from "../shared/ExtensionFacts";
import FaqList from "../shared/FaqList";
import Screenshot from "../shared/Screenshot";
import TranslatedList, { numberedKeys } from "../shared/TranslatedList";
import LocalLink from "../../local-link/LocalLink";

const GROUP = "CLAIMER";
const POPUP_SIZES = "(max-width: 767px) 80vw, 340px";

function FreeGameClaimer() {
  const { text, language } = useLanguage();
  // Changes with every release, so only the fully translated languages have it
  const hasWhatsNew = !isPartialLanguage(language);
  const sections = [
    { id: "setup", icon: faListOl, text: text.EXTENSION.setup_title },
    { id: "features", icon: faLightbulb, text: text.GENERAL.features },
    donateSection(text.GENERAL.donate),
    ...(hasWhatsNew
      ? [
          {
            id: "whats-new",
            icon: faWandMagicSparkles,
            text: text.CLAIMER.whats_new_nav,
          },
        ]
      : []),
    { id: "privacy", icon: faShieldHalved, text: text.CLAIMER.permissions_nav },
    { id: "faq", icon: faCircleQuestion, text: text.EXTENSION.faq_title },
  ];

  return (
    <ExtensionPage
      extension={FREE_GAME_CLAIMER}
      icon={{ src: `${IMAGES_URL}/claimer.webp`, alt: "" }}
      sections={sections}
      extraLinks={[
        {
          href: "/free-games",
          text: text.FREE_GAMES.title,
          icon: faGamepad,
          link: true,
          internal: true,
        },
      ]}
      welcome={{
        group: GROUP,
        stepKeys: ["step2", "step3", "step4"],
        repo: "epic-free-games-claim",
      }}
    >
      <section id="about">
        <p className="ext-lead">{text.CLAIMER.tagline}</p>
        <ExtensionFacts
          extension={FREE_GAME_CLAIMER}
          factKeys={["fact_browsers", "fact_free", "fact_open_source"]}
        />
        <p>{text.CLAIMER.intro}</p>
        <p>
          <LocalLink to="/free-games">{text.CLAIMER.free_games_link}</LocalLink>
        </p>
        <Screenshot
          name="claimer-promo"
          width={700}
          height={280}
          alt={text.CLAIMER.promo_alt}
          isEager
        />
      </section>

      <section id="setup">
        <h2>{text.EXTENSION.setup_title}</h2>
        <TranslatedList
          group={GROUP}
          keys={numberedKeys("step", 4)}
          ordered
          className="ext-steps"
        />
        <Screenshot
          name="claimer-settings"
          width={360}
          height={600}
          alt={text.CLAIMER.settings_caption}
          caption={text.CLAIMER.settings_caption}
          className="ext-shot-popup"
          sizes={POPUP_SIZES}
        />
      </section>

      <section id="features">
        <h2>{text.GENERAL.features}</h2>
        <TranslatedList group={GROUP} keys={numberedKeys("feature", 10)} />
        <Screenshot
          name="claimer-library"
          width={360}
          height={480}
          alt={text.CLAIMER.library_caption}
          caption={text.CLAIMER.library_caption}
          className="ext-shot-popup"
          sizes={POPUP_SIZES}
        />
      </section>

      <Donate source={extensionDonateSource(FREE_GAME_CLAIMER)} />

      {/* The extension's popup links here: keep the id "whats-new". */}
      {hasWhatsNew && (
        <section id="whats-new">
          <h2>{text.CLAIMER.whats_new_title}</h2>
          <TranslatedList group={GROUP} keys={numberedKeys("new", 6)} />
          <h3>{text.CLAIMER.whats_new_prev_title}</h3>
          <TranslatedList group={GROUP} keys={numberedKeys("prev", 4)} />
        </section>
      )}

      <section id="privacy">
        <h2>{text.CLAIMER.permissions_title}</h2>
        <p>{text.CLAIMER.permissions_intro}</p>
        <TranslatedList group={GROUP} keys={numberedKeys("perm", 7)} />
        <h3>{text.CLAIMER.cant_title}</h3>
        <TranslatedList group={GROUP} keys={numberedKeys("cant", 3)} />
        <h3>{text.EXTENSION.privacy_title}</h3>
        <TranslatedList group={GROUP} keys={numberedKeys("privacy", 2)} />
        <p>{text.EXTENSION.privacy_uninstall}</p>
      </section>

      <section id="faq">
        <h2>{text.EXTENSION.faq_title}</h2>
        <FaqList group={GROUP} count={11} ids={{ 11: "epic-sign-in" }} />
        <p>
          {text.EXTENSION.faq_bug}{" "}
          <a
            href={`${FREE_GAME_CLAIMER.githubUrl}/issues`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {text.EXTENSION.faq_bug_link}
          </a>
        </p>
      </section>
    </ExtensionPage>
  );
}

export default FreeGameClaimer;
