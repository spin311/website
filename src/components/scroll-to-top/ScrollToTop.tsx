import { useLocation } from "react-router-dom";
import { useEffect } from "react";

/**
 * Opens each page at the top, or at the section its #hash names, e.g. the extension
 * popup's link to /free-game-claimer#whats-new. The browser's own jump to the hash is
 * undone when the app renders over the prerendered page, so it is repeated here.
 * A changed query (?welcome=1, the "See everything" link, Back) counts as a new page.
 */
function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    // Read once per page: an in-page anchor click must keep its smooth scroll.
    const hash = window.location.hash.slice(1);
    const target = hash ? document.getElementById(hash) : null;
    if (target) {
      target.scrollIntoView({ behavior: "instant", block: "start" });
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search]);

  return null;
}

export default ScrollToTop;
