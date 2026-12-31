export type Phone = "android" | "ios";

/** Which phone or tablet this is, or null on a computer. An iPad calls itself a Mac, but only an iPad has touch points. */
export function phoneOf({
  userAgent,
  maxTouchPoints,
}: Pick<Navigator, "userAgent" | "maxTouchPoints">): Phone | null {
  if (/Android/i.test(userAgent)) {
    return "android";
  }
  const isIpad = /Macintosh/.test(userAgent) && maxTouchPoints > 1;
  return isIpad || /iPhone|iPad|iPod/.test(userAgent) ? "ios" : null;
}

/** The page's address to open on a computer. The tag tells these visits apart in the stores' reports. */
export const computerLink = (origin: string, pathname: string) =>
  `${origin}${pathname}?utm_source=phone`;
