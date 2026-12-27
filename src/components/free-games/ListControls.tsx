import React, { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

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
import { storeFilters, storeLabel } from "./schedule";

type ListControlsProps = {
  /** Every game the filters choose from. */
  games: FreeGame[];
  controls: Controls;
  onChange: (change: Partial<Controls>) => void;
  searchLabel: string;
  searchRef: React.Ref<HTMLInputElement>;
  /** More checkboxes, after the ones that hide games. */
  children?: React.ReactNode;
};

function ListControls({
  games,
  controls,
  onChange,
  searchLabel,
  searchRef,
  children,
}: ListControlsProps) {
  const root = useRef<HTMLDivElement>(null);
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

  const storeOptions = storeFilters(games).map(({ store, count }) => ({
    value: store,
    label: storeLabel(store, t),
    count,
  }));
  const tagOptions = tagsIn(games).map(({ tag, count }) => ({
    value: tag,
    label: t[`tag_${tag}`],
    count,
  }));
  const deviceOptions = devicesIn(games).map((device) => ({
    value: device,
    label: t[`device_${device}`],
    count: games.filter((game) => devicesOf(game).includes(device)).length,
  }));

  const without = <T,>(values: T[], value: T) =>
    values.filter((other) => other !== value);
  const chosen = [
    ...storeOptions
      .filter(({ value }) => controls.stores.includes(value))
      .map(({ value, label }) => ({
        key: `stores ${value}`,
        label,
        change: { stores: without(controls.stores, value) },
      })),
    ...tagOptions
      .filter(({ value }) => controls.tags.includes(value))
      .map(({ value, label }) => ({
        key: `tags ${value}`,
        label,
        change: { tags: without(controls.tags, value) },
      })),
    ...deviceOptions
      .filter(({ value }) => controls.devices.includes(value))
      .map(({ value, label }) => ({
        key: `devices ${value}`,
        label,
        change: { devices: without(controls.devices, value) },
      })),
  ];
  const remove = (change: Partial<Controls>) => {
    onChange(change);
    // The button that had the focus goes away
    root.current?.querySelector<HTMLElement>(".fg-menu > button")?.focus();
  };

  return (
    <div
      ref={root}
      className="fg-controls"
      role="search"
      aria-label={searchLabel}
    >
      <div className="fg-search">
        <input
          ref={searchRef}
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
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
        {storeOptions.length > 1 && (
          <FilterMenu
            label={t.store_label}
            allLabel={t.store_all}
            options={storeOptions}
            chosen={controls.stores}
            onChange={(stores) => onChange({ stores })}
            {...menuProps("store")}
          />
        )}
        {tagOptions.length > 1 && (
          <FilterMenu
            label={t.tag_label}
            allLabel={t.tag_all}
            searchLabel={t.tag_search}
            noMatch={t.tag_none}
            options={tagOptions}
            chosen={controls.tags}
            onChange={(tags) => onChange({ tags })}
            {...menuProps("tag")}
          />
        )}
        {deviceOptions.length > 1 && (
          <FilterMenu
            label={t.device_label}
            allLabel={t.device_all}
            options={deviceOptions}
            chosen={controls.devices}
            onChange={(devices) => onChange({ devices })}
            {...menuProps("device")}
          />
        )}
      </div>
      {chosen.length > 0 && (
        <ul className="fg-chosen">
          {chosen.map(({ key, label, change }) => (
            <li key={key}>
              <button
                type="button"
                aria-label={t.remove_filter.replace("{name}", label)}
                onClick={() => remove(change)}
              >
                {label} <FontAwesomeIcon icon={faXmark} />
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="fg-clear"
              onClick={() => remove({ stores: [], tags: [], devices: [] })}
            >
              {t.clear_filters}
            </button>
          </li>
        </ul>
      )}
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
        {children}
      </div>
    </div>
  );
}

export default ListControls;
