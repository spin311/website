import React, { useState } from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import { useLanguage } from "../../context/LanguageContext";
import {
  type Controls,
  devicesIn,
  devicesOf,
  type Exclusion,
  EXCLUSIONS,
  type Sort,
  SORTS,
  tagsIn,
} from "./controls";
import FilterMenu from "./FilterMenu";
import { storeFilters } from "./schedule";

type ListControlsProps = {
  /** Every game the filters choose from. */
  games: FreeGame[];
  controls: Controls;
  onChange: (change: Partial<Controls>) => void;
  searchRef: React.Ref<HTMLInputElement>;
};

function ListControls({
  games,
  controls,
  onChange,
  searchRef,
}: ListControlsProps) {
  const { text } = useLanguage();
  const t = text.FREE_GAMES;
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuProps = (name: string) => ({
    isOpen: openMenu === name,
    onToggle: (isOpen: boolean) => setOpenMenu(isOpen ? name : null),
  });
  const toggleHidden = (exclusion: Exclusion, isHidden: boolean) =>
    onChange({
      hidden: EXCLUSIONS.filter((other) =>
        other === exclusion ? isHidden : controls.hidden.includes(other),
      ),
    });

  return (
    <div className="fg-controls" role="search">
      <div className="fg-search">
        <input
          ref={searchRef}
          type="search"
          aria-label={t.search_label}
          placeholder={t.search_label}
          value={controls.query}
          onChange={(event) => onChange({ query: event.target.value })}
        />
        <select
          aria-label={t.sort_label}
          value={controls.sort}
          onChange={(event) => onChange({ sort: event.target.value as Sort })}
        >
          {SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {t[`sort_${sort}`]}
            </option>
          ))}
        </select>
      </div>
      <div className="fg-menus">
        <FilterMenu
          label={t.store_label}
          allLabel={t.store_all}
          options={storeFilters(games).map(({ store, count }) => ({
            value: store,
            label: store,
            count,
          }))}
          chosen={controls.stores}
          onChange={(stores) => onChange({ stores })}
          {...menuProps("store")}
        />
        <FilterMenu
          label={t.tag_label}
          allLabel={t.tag_all}
          options={tagsIn(games).map(({ tag, count }) => ({
            value: tag,
            label: t[`tag_${tag}`],
            count,
          }))}
          chosen={controls.tags}
          onChange={(tags) => onChange({ tags })}
          {...menuProps("tag")}
        />
        <FilterMenu
          label={t.device_label}
          allLabel={t.device_all}
          options={devicesIn(games).map((device) => ({
            value: device,
            label: t[`device_${device}`],
            count: games.filter((game) => devicesOf(game).includes(device))
              .length,
          }))}
          chosen={controls.devices}
          onChange={(devices) => onChange({ devices })}
          {...menuProps("device")}
        />
      </div>
      <div className="fg-exclusions">
        {EXCLUSIONS.map((exclusion) => (
          <label key={exclusion}>
            <input
              type="checkbox"
              checked={controls.hidden.includes(exclusion)}
              onChange={(event) =>
                toggleHidden(exclusion, event.target.checked)
              }
            />
            {t[`hide_${exclusion}`]}
          </label>
        ))}
      </div>
    </div>
  );
}

export default ListControls;
