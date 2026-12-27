import React, { useRef, useState } from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { useLanguage } from "../../context/LanguageContext";
import {
  applyControls,
  availableControls,
  type Controls,
  DEFAULT_CONTROLS,
  type Exclusion,
} from "./controls";
import GameGrid from "./GameGrid";
import ListControls from "./ListControls";
import type { Clock } from "./useClock";
import { useControls, useSearchFlag } from "./useControls";

// The rest opens with a button
const FIRST_CARDS = 8;

type DlcSectionProps = {
  dlc: FreeGame[];
  /** Shared with the games: who hides mature games doesn't expect them here either. */
  hidden: Exclusion[];
  onHiddenChange: (hidden: Exclusion[]) => void;
  clock: Clock;
};

/** Paid DLC that is free now; the rest shows only when asked for. */
function DlcSection({ dlc, hidden, onHiddenChange, clock }: DlcSectionProps) {
  const { text } = useLanguage();
  const t = text.FREE_GAMES;
  const [chosen, changeControls] = useControls("dlc_");
  const [showsAllKinds, setShowsAllKinds] = useSearchFlag("dlc_all");
  const [showsAllCards, setShowsAllCards] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);

  const discounted = dlc.filter(({ kind }) => kind === "discount");
  const listed = showsAllKinds ? dlc : discounted;
  const controls = { ...availableControls(chosen, listed), hidden };
  const found = applyControls(listed, controls);
  const shown = showsAllCards ? found : found.slice(0, FIRST_CARDS);

  const change = ({ hidden: newHidden, ...own }: Partial<Controls>) => {
    if (newHidden) {
      onHiddenChange(newHidden);
    } else {
      changeControls(own);
    }
  };
  const clearFilters = () => {
    changeControls({ ...DEFAULT_CONTROLS, sort: controls.sort });
    onHiddenChange([]);
    // The button that had the focus goes away
    searchInput.current?.focus();
  };

  return (
    <section id="extras">
      <h2>{t.nav_extras}</h2>
      <p>{t.dlc_text}</p>
      <ListControls
        games={listed}
        controls={controls}
        onChange={change}
        searchLabel={t.dlc_search}
        searchRef={searchInput}
      >
        {dlc.length > discounted.length && (
          <label>
            <input
              type="checkbox"
              checked={showsAllKinds}
              onChange={(event) => setShowsAllKinds(event.target.checked)}
            />
            {t.dlc_other_kinds.replace(
              "{count}",
              String(dlc.length - discounted.length),
            )}
          </label>
        )}
      </ListControls>
      <p className="fg-hidden" role="status">
        {t.dlc_shown.replace("{count}", String(found.length))}
      </p>
      <GameGrid games={shown} state="now" clock={clock} />
      {listed.length === 0 && <p>{t.dlc_empty}</p>}
      {listed.length > 0 && found.length === 0 && (
        <div className="fg-empty">
          <p>{t.dlc_filter_empty}</p>
          <button type="button" className="fg-secondary" onClick={clearFilters}>
            {t.clear_filters}
          </button>
        </div>
      )}
      {found.length > FIRST_CARDS && (
        <button
          type="button"
          className="fg-secondary fg-more"
          aria-expanded={showsAllCards}
          onClick={() => setShowsAllCards(!showsAllCards)}
        >
          {showsAllCards
            ? t.extras_fewer
            : t.extras_all.replace("{count}", String(found.length))}
        </button>
      )}
    </section>
  );
}

export default DlcSection;
