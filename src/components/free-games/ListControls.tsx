import React from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { useLanguage } from "../../context/LanguageContext";
import {
  type Controls,
  type Device,
  devicesIn,
  type Sort,
  SORTS,
} from "./controls";
import { storeFilters } from "./schedule";

type ListControlsProps = {
  /** Every game the filters choose from. */
  games: FreeGame[];
  controls: Controls;
  onChange: (change: Partial<Controls>) => void;
};

function ListControls({ games, controls, onChange }: ListControlsProps) {
  const { text } = useLanguage();
  const t = text.FREE_GAMES;
  const stores = storeFilters(games);
  const devices = devicesIn(games);

  return (
    <div className="fg-controls">
      {stores.length > 1 && (
        <div className="fg-filters" role="group" aria-label={t.filter_label}>
          <button
            type="button"
            aria-pressed={controls.store === null}
            onClick={() => onChange({ store: null })}
          >
            {t.filter_all.replace("{count}", String(games.length))}
          </button>
          {stores.map(({ store, count }) => (
            <button
              key={store}
              type="button"
              aria-pressed={controls.store === store}
              onClick={() => onChange({ store })}
            >
              {store} ({count})
            </button>
          ))}
        </div>
      )}
      <div className="fg-selects">
        <label>
          {t.sort_label}
          <select
            value={controls.sort}
            onChange={(event) => onChange({ sort: event.target.value as Sort })}
          >
            {SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t[`sort_${sort}`]}
              </option>
            ))}
          </select>
        </label>
        {devices.length > 1 && (
          <label>
            {t.device_label}
            <select
              value={controls.device ?? ""}
              onChange={(event) =>
                onChange({
                  device: (event.target.value || null) as Device | null,
                })
              }
            >
              <option value="">{t.device_all}</option>
              {devices.map((device) => (
                <option key={device} value={device}>
                  {t[`device_${device}`]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

export default ListControls;
