import React from "react";

import type { FreeGamesData } from "../../../scripts/free-games/model.mjs";
import { useLanguage } from "../../context/LanguageContext";
import { formatMoment, isStale } from "./schedule";
import type { Clock } from "./useClock";

type ListStatusProps = { data: FreeGamesData; clock: Clock };

/** When the list was updated, and what may be missing or out of date in it. */
function ListStatus({ data, clock: { now, timeZone } }: ListStatusProps) {
  const { text, language } = useLanguage();
  const t = text.FREE_GAMES;
  const updated = formatMoment(data.updatedAt, language, timeZone);

  return (
    <>
      <p className="fg-updated">{t.updated.replace("{date}", updated)}</p>
      {data.failedSources.length > 0 && (
        <p className="fg-notice" role="status">
          {t.failed_sources.replace("{sources}", data.failedSources.join(", "))}
        </p>
      )}
      {isStale(data.updatedAt, now) && (
        <p className="fg-notice" role="status">
          {t.stale.replace("{date}", updated)}
        </p>
      )}
    </>
  );
}

export default ListStatus;
