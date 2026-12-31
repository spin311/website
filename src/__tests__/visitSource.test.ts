import { describe, expect, it } from "vitest";

import { FREE_GAME_CLAIMER } from "../components/extensions/extensionInfo";
import { visitSource, withVisitSource } from "../helpers/visitSource";

describe("the channel that brought a visit", () => {
  it("is read from the address, only when we know it", () => {
    expect(visitSource("?utm_source=tiktok&lang=sl")).toBe("tiktok");
    expect(visitSource("?utm_source=freegameclaimer-app")).toBe(
      "freegameclaimer-app",
    );
    expect(visitSource("?utm_source=<script>")).toBeNull();
    expect(visitSource("?utm_source=")).toBeNull();
    expect(visitSource("")).toBeNull();
  });

  it("replaces only the source in our store links", () => {
    expect(withVisitSource(FREE_GAME_CLAIMER.chromeUrl, "x")).toBe(
      "https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk?utm_source=x&utm_medium=landing-page",
    );
    expect(withVisitSource(FREE_GAME_CLAIMER.firefoxUrl, "x")).toContain(
      "utm_source=x&utm_medium=landing-page",
    );
  });

  it("leaves other links alone", () => {
    for (const href of [
      "https://store.steampowered.com/app/1/?utm_source=website",
      "https://addons.mozilla.org/firefox/addon/x/?utm_source=uninstall-page",
      FREE_GAME_CLAIMER.githubUrl,
    ]) {
      expect(withVisitSource(href, "x")).toBe(href);
    }
  });
});
