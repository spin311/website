import { useEffect, useState } from "react";

import {
  type Controls,
  controlsFromSearch,
  DEFAULT_CONTROLS,
  searchWithControls,
} from "./controls";

/** The list's sorting and filters, kept in the address so a reload or a shared link has them. */
export function useControls(): [Controls, (change: Partial<Controls>) => void] {
  const [controls, setControls] = useState(DEFAULT_CONTROLS);

  // After the first render, which has to match the prerendered page
  useEffect(() => {
    setControls(controlsFromSearch(window.location.search));
  }, []);

  const change = (changed: Partial<Controls>) => {
    const next = { ...controls, ...changed };
    setControls(next);
    const { pathname, search, hash } = window.location;
    // Not through the router: ScrollToTop treats a changed query as a new page
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${searchWithControls(search, next)}${hash}`,
    );
  };

  return [controls, change];
}
