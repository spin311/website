import React from "react";

import type { FreeGame } from "../../../scripts/free-games/model.mjs";
import type { Tag } from "../../../scripts/free-games/tags.mjs";
import { useLanguage } from "../../context/LanguageContext";
import {
  type Controls,
  type Device,
  devicesIn,
  type Exclusion,
  EXCLUSIONS,
  type Sort,
  SORTS,
  tagsIn,
} from "./controls";
import { storeFilters } from "./schedule";

type Option = { value: string; label: string };

type SelectProps = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
};

function Select({ label, value, options, onChange }: SelectProps) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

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
  const toggleHidden = (exclusion: Exclusion, isHidden: boolean) =>
    onChange({
      hidden: EXCLUSIONS.filter((other) =>
        other === exclusion ? isHidden : controls.hidden.includes(other),
      ),
    });

  return (
    <div className="fg-controls" role="search">
      <input
        ref={searchRef}
        type="search"
        aria-label={t.search_label}
        placeholder={t.search_label}
        value={controls.query}
        onChange={(event) => onChange({ query: event.target.value })}
      />
      <div className="fg-selects">
        <Select
          label={t.sort_label}
          value={controls.sort}
          options={SORTS.map((sort) => ({
            value: sort,
            label: t[`sort_${sort}`],
          }))}
          onChange={(sort) => onChange({ sort: sort as Sort })}
        />
        <Select
          label={t.store_label}
          value={controls.store ?? ""}
          options={[
            { value: "", label: t.store_all },
            ...storeFilters(games).map(({ store, count }) => ({
              value: store,
              label: `${store} (${count})`,
            })),
          ]}
          onChange={(store) => onChange({ store: store || null })}
        />
        <Select
          label={t.tag_label}
          value={controls.tag ?? ""}
          options={[
            { value: "", label: t.tag_all },
            ...tagsIn(games).map(({ tag, count }) => ({
              value: tag,
              label: `${t[`tag_${tag}`]} (${count})`,
            })),
          ]}
          onChange={(tag) => onChange({ tag: (tag || null) as Tag | null })}
        />
        <Select
          label={t.device_label}
          value={controls.device ?? ""}
          options={[
            { value: "", label: t.device_all },
            ...devicesIn(games).map((device) => ({
              value: device,
              label: t[`device_${device}`],
            })),
          ]}
          onChange={(device) =>
            onChange({ device: (device || null) as Device | null })
          }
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
