import { faGamepad } from "@fortawesome/free-solid-svg-icons";
import { faChrome } from "@fortawesome/free-brands-svg-icons/faChrome";
import { faFirefoxBrowser } from "@fortawesome/free-brands-svg-icons/faFirefoxBrowser";

import { Link } from "../../types/ComponentTypes";
import { FREE_GAME_CLAIMER } from "../extensions/extensionInfo";

/** Installs show up as "website / <medium>" in the stores' reports. */
export type UtmMedium = "free-games" | "free-games-epic";

export function storeUrls(medium: UtmMedium) {
  const tag = (url: string) =>
    `${url.split("?")[0]}?utm_source=website&utm_medium=${medium}`;
  return {
    chrome: tag(FREE_GAME_CLAIMER.chromeUrl),
    firefox: tag(FREE_GAME_CLAIMER.firefoxUrl),
  };
}

export function claimerHeaderLinks(
  medium: UtmMedium,
  text: Record<string, Record<string, string>>,
): Link[] {
  const urls = storeUrls(medium);
  return [
    {
      href: FREE_GAME_CLAIMER.page,
      text: FREE_GAME_CLAIMER.name,
      icon: faGamepad,
      link: true,
      internal: true,
    },
    {
      href: urls.chrome,
      text: text.EXTENSION.add_chrome,
      icon: faChrome,
      link: true,
      internal: false,
    },
    {
      href: urls.firefox,
      text: text.EXTENSION.add_firefox,
      icon: faFirefoxBrowser,
      link: true,
      internal: false,
    },
  ];
}
