import React, { useEffect, useId, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";

type Option<T extends string> = { value: T; label: string; count: number };

type FilterMenuProps<T extends string> = {
  label: string;
  /** The button that unticks everything, e.g. "All stores". */
  allLabel: string;
  options: Option<T>[];
  /** Empty means all. */
  chosen: T[];
  onChange: (chosen: T[]) => void;
  isOpen: boolean;
  onToggle: (isOpen: boolean) => void;
};

/** A button that opens a list of checkboxes, for a choice of several values. */
function FilterMenu<T extends string>({
  label,
  allLabel,
  options,
  chosen,
  onChange,
  isOpen,
  onToggle,
}: FilterMenuProps<T>) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) {
        onToggle(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  });

  const closeOnEscape = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape" || !isOpen) {
      return;
    }
    onToggle(false);
    button.current?.focus();
  };
  const toggle = (value: T, isChosen: boolean) =>
    onChange(
      options
        .map((option) => option.value)
        .filter((other) =>
          other === value ? isChosen : chosen.includes(other),
        ),
    );

  return (
    <div ref={root} className="fg-menu" onKeyDown={closeOnEscape}>
      <button
        ref={button}
        type="button"
        className={chosen.length > 0 ? "fg-menu-active" : undefined}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => onToggle(!isOpen)}
      >
        <span>
          {label}
          {chosen.length > 0 && ` (${chosen.length})`}
        </span>
        <FontAwesomeIcon icon={faChevronDown} />
      </button>
      <div
        id={panelId}
        className="fg-menu-panel"
        role="group"
        aria-label={label}
        hidden={!isOpen}
      >
        <button type="button" onClick={() => onChange([])}>
          {allLabel}
        </button>
        <ul>
          {options.map(({ value, label: name, count }) => (
            <li key={value}>
              <label>
                <input
                  type="checkbox"
                  checked={chosen.includes(value)}
                  onChange={(event) => toggle(value, event.target.checked)}
                />
                <span>{name}</span>
                <span className="fg-count">{count}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default FilterMenu;
