// The channels whose links to this site carry utm_source. Anything else counts as "website".
const SOURCES = [
  "x",
  "youtube",
  "tiktok",
  "discord",
  "discord-bot",
  "freegameclaimer-app",
  "phone",
];
const STORE_HOSTS = ["chromewebstore.google.com", "addons.mozilla.org"];

/** The channel that brought this visit, or null. */
export function visitSource(search: string): string | null {
  const source = new URLSearchParams(search).get("utm_source");
  return source && SOURCES.includes(source) ? source : null;
}

/** A store link with the visit's channel in place of "website". Other links stay as they are. */
export function withVisitSource(href: string, source: string): string {
  const url = new URL(href);
  const isOurs =
    STORE_HOSTS.includes(url.hostname) &&
    url.searchParams.get("utm_source") === "website";
  if (!isOurs) {
    return href;
  }
  url.searchParams.set("utm_source", source);
  return url.href;
}

/**
 * Keeps the channel in every store link clicked in this visit, also in the FAQ's text and after
 * moving to another page. It changes the link on the click, so the prerendered HTML still matches,
 * and it stores nothing.
 */
export function passOnVisitSource(search: string): void {
  const source = visitSource(search);
  if (!source) {
    return;
  }
  const update = (event: Event) => {
    const link = (event.target as Element | null)?.closest?.("a[href]");
    if (link instanceof HTMLAnchorElement && link.protocol === "https:") {
      link.href = withVisitSource(link.href, source);
    }
  };
  // auxclick is the middle button, contextmenu is before "Copy link"
  for (const type of ["click", "auxclick", "contextmenu"]) {
    document.addEventListener(type, update, { capture: true });
  }
}
