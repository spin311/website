import React from "react";

import { useLanguage } from "../../context/LanguageContext";
import usePhone from "../../hooks/usePhone";
import { FREE_GAME_CLAIMER } from "../extensions/extensionInfo";
import PhoneInstall from "../extensions/shared/PhoneInstall";
import LocalLink from "../local-link/LocalLink";
import { storeUrls, type UtmMedium } from "./claimerLinks";

/** Free Game Claimer, for readers who would rather not come back for every game. */
function ClaimerSection({ medium }: { medium: UtmMedium }) {
  const { text } = useLanguage();
  const t = text.FREE_GAMES;
  const urls = storeUrls(medium);
  const phone = usePhone();

  return (
    <section id="claimer">
      <h2>{t.claimer_title}</h2>
      <p>{t.claimer_text}</p>
      {phone && (
        <PhoneInstall
          extension={FREE_GAME_CLAIMER}
          phone={phone}
          firefoxUrl={urls.firefox}
        />
      )}
      <p className="fg-actions">
        {!phone && (
          <>
            <a
              className="fg-claim"
              href={urls.chrome}
              target="_blank"
              rel="noopener noreferrer"
            >
              {text.EXTENSION.add_chrome}
            </a>
            <a
              className="fg-claim"
              href={urls.firefox}
              target="_blank"
              rel="noopener noreferrer"
            >
              {text.EXTENSION.add_firefox}
            </a>
          </>
        )}
        <LocalLink to={FREE_GAME_CLAIMER.page}>{t.how_it_works}</LocalLink>
      </p>
    </section>
  );
}

export default ClaimerSection;
