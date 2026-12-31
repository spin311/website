import { describe, expect, it } from "vitest";

import { hostFiles } from "../../scripts/hostFiles.mjs";

describe("hostFiles", () => {
  it("gives Netlify a forced rewrite for each localized page and nothing else", () => {
    expect(hostFiles(true, ["/sl/contact"])).toEqual({
      _redirects: "/sl/contact /sl/contact/index.html 200!\n",
    });
  });

  it("gives Cloudflare no Netlify-only rewrites", () => {
    const files = hostFiles(false, ["/sl/contact"]);
    expect(Object.keys(files).sort()).toEqual(["_headers", "_redirects"]);
    expect(Object.values(files).join("")).not.toContain("200!");
  });

  it("keeps the old app downloads working on Cloudflare", () => {
    const release =
      "https://github.com/spin311/website/releases/download/android-apps";
    expect(hostFiles(false, [])._redirects).toBe(
      `/assets/files/Gobar.apk ${release}/Gobar.apk 301\n` +
        `/assets/files/KeSi.apk ${release}/KeSi.apk 301\n`,
    );
  });

  it("sends language codes with capitals to the lowercase address on Cloudflare", () => {
    const redirects = hostFiles(false, ["/zh-cn", "/zh-cn/contact", "/sl"]);
    expect(redirects._redirects).toMatch(
      /\n\/zh-CN \/zh-cn 301\n\/zh-CN\/\* \/zh-cn\/:splat 301\n$/,
    );
  });

  it("sends the same headers from Cloudflare as Netlify does", () => {
    const headers = hostFiles(false, [])._headers;
    expect(headers).toContain(
      "/*\n  Strict-Transport-Security: max-age=31536000\n",
    );
    expect(headers).toMatch(
      /^\/static\/\*\n(?: {2}! Cache-Control\n)? {2}Cache-Control: public, max-age=31536000, immutable$/m,
    );
    expect(headers).toMatch(
      /^\/free-games\.json\n {2}Access-Control-Allow-Origin: \*$/m,
    );
    expect(headers).toMatch(
      /^\/free-games\.xml\n(?: {2}! Content-Type\n)? {2}Content-Type: application\/rss\+xml; charset=UTF-8\n {2}Access-Control-Allow-Origin: \*$/m,
    );
  });

  it("sends the basic security headers with every page", () => {
    const everyPage = hostFiles(false, [])._headers.split("\n/")[0];
    expect(everyPage).toContain("  X-Content-Type-Options: nosniff");
    expect(everyPage).toContain(
      "  Referrer-Policy: strict-origin-when-cross-origin",
    );
    expect(everyPage).toContain("  Content-Security-Policy: ");
    expect(everyPage).toContain("frame-ancestors 'self'");
  });

  it("lets browsers keep pictures for a day", () => {
    const headers = hostFiles(false, [])._headers;
    for (const folder of ["flags", "images", "svgs"]) {
      expect(headers).toContain(
        `/assets/${folder}/*\n  Cache-Control: public, max-age=86400\n`,
      );
    }
  });

  it("names the encoding of text files, which Cloudflare leaves out", () => {
    const headers = hostFiles(false, [])._headers;
    for (const file of ["llms", "robots"]) {
      expect(headers).toContain(
        `/${file}.txt\n  Content-Type: text/plain; charset=UTF-8\n`,
      );
    }
  });
});
