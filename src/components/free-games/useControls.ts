import { useEffect, useState } from "react";

import {
  type Controls,
  controlsFromSearch,
  DEFAULT_CONTROLS,
  searchWithControls,
} from "./controls";

// Not through the router: ScrollToTop treats a changed query as a new page
function replaceSearch(change: (search: string) => string) {
  const { pathname, search, hash } = window.location;
  window.history.replaceState(
    window.history.state,
    "",
    `${pathname}${change(search)}${hash}`,
  );
}

/** A list's sorting and filters, kept in the address so a reload or a shared link has them. */
export function useControls(
  prefix = "",
): [Controls, (change: Partial<Controls>) => void] {
  const [controls, setControls] = useState(DEFAULT_CONTROLS);

  // After the first render, which has to match the prerendered page
  useEffect(() => {
    setControls(controlsFromSearch(window.location.search, prefix));
  }, [prefix]);

  const change = (changed: Partial<Controls>) => {
    const next = { ...controls, ...changed };
    setControls(next);
    replaceSearch((search) => searchWithControls(search, next, prefix));
  };

  return [controls, change];
}

/** A setting that is off by default and `name=1` in the address when on. */
export function useSearchFlag(
  name: string,
): [boolean, (isOn: boolean) => void] {
  const [isOn, setIsOn] = useState(false);
  useEffect(() => {
    setIsOn(new URLSearchParams(window.location.search).get(name) === "1");
  }, [name]);

  const change = (next: boolean) => {
    setIsOn(next);
    replaceSearch((search) => {
      const params = new URLSearchParams(search);
      if (next) {
        params.set(name, "1");
      } else {
        params.delete(name);
      }
      const query = params.toString();
      return query ? `?${query}` : "";
    });
  };

  return [isOn, change];
}
