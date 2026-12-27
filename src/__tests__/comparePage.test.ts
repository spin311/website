import { describe, expect, it } from "vitest";

import { comparePage, readPage } from "../../scripts/comparePage.mjs";

const HTML = `<html lang="sl"><head><title>Stik</title>
<link rel="canonical" href="https://svitspindler.com/sl/contact"/>
<script type="module" src="/static/index.js"></script></head></html>`;

const page = (
  { status = 200, body = HTML, headers = {} } = {},
  origin = "https://old.example",
) =>
  readPage(
    new Response(body, {
      status,
      headers: { "content-type": "text/html; charset=UTF-8", ...headers },
    }),
    body,
    origin,
  );

describe("comparePage", () => {
  it("finds nothing on identical pages", () => {
    expect(comparePage(page(), page())).toEqual([]);
  });

  it("ignores how a host writes the same header", () => {
    const netlify = page({
      headers: { "cache-control": "public,max-age=0,must-revalidate" },
    });
    const cloudflare = page({
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=0, must-revalidate",
      },
    });
    expect(comparePage(netlify, cloudflare)).toEqual([]);
  });

  it("compares only how long HTTPS is required", () => {
    const hsts = (value: string) =>
      page({ headers: { "strict-transport-security": value } });
    const site = hsts("max-age=31536000");
    expect(
      comparePage(hsts("max-age=31536000; includeSubDomains; preload"), site),
    ).toEqual([]);
    expect(comparePage(site, hsts("max-age=0"))).toHaveLength(1);
    expect(comparePage(site, page())).toHaveLength(1);
  });

  it("treats both names of the JavaScript type as the same", () => {
    const script = (type: string) =>
      page({ body: "", headers: { "content-type": `${type}; charset=UTF-8` } });
    expect(
      comparePage(script("application/javascript"), script("text/javascript")),
    ).toEqual([]);
  });

  it("ignores a missing encoding only where the file itself settles it", () => {
    const withoutHeader = (type: string, body: string) => [
      page({ body, headers: { "content-type": `${type}; charset=UTF-8` } }),
      page({ body, headers: { "content-type": type } }),
    ];
    const compare = (type: string, body = "") => {
      const [before, after] = withoutHeader(type, body);
      return comparePage(before, after);
    };
    expect(
      compare(
        "text/html",
        HTML.replace("<head>", '<head><meta charset="utf-8"/>'),
      ),
    ).toEqual([]);
    expect(compare("text/javascript")).toEqual([]);
    expect(compare("text/html", HTML)).toHaveLength(1);
    expect(compare("text/plain")).toHaveLength(1);
  });

  it("ignores the type and caching of a redirect, which has no content", () => {
    const location = { location: "https://github.com/spin311" };
    const bare = new Response(null, { status: 301, headers: location });
    expect(
      comparePage(
        page({
          status: 301,
          body: "",
          headers: { ...location, "cache-control": "public,max-age=0" },
        }),
        readPage(bare, "", "https://new.example"),
      ),
    ).toEqual([]);
  });

  it("compares redirects to the host itself as paths", () => {
    const redirect = (origin: string) =>
      page({ status: 301, headers: { location: `${origin}/contact` } }, origin);
    expect(
      comparePage(
        redirect("https://old.example"),
        redirect("https://new.example"),
      ),
    ).toEqual([]);
  });

  it.each([
    ["status", { status: 404 }],
    ["title", { body: HTML.replace("Stik", "Contact") }],
    ["lang", { body: HTML.replace('lang="sl"', 'lang="en"') }],
    ["canonical", { body: HTML.replace("/sl/contact", "/contact") }],
    [
      "access-control-allow-origin",
      { headers: { "access-control-allow-origin": "*" } },
    ],
    ["x-robots-tag", { headers: { "x-robots-tag": "noindex" } }],
  ])("reports a different %s once", (name, changes) => {
    const differences = comparePage(page(), page(changes));
    expect(differences).toHaveLength(1);
    expect(differences[0]).toContain(name);
  });

  it("reports a cookie", () => {
    const differences = comparePage(
      page(),
      page({ headers: { "set-cookie": "__cf_bm=1" } }),
    );
    expect(differences).toHaveLength(1);
    expect(differences[0]).toContain("cookie");
  });

  it.each([
    "https://static.cloudflareinsights.com/beacon.min.js",
    "/cdn-cgi/scripts/email-decode.min.js",
  ])("reports the added script %s", (src) => {
    const body = HTML.replace(
      "</head>",
      `<script src="${src}"></script></head>`,
    );
    const differences = comparePage(page(), page({ body }));
    expect(differences).toHaveLength(1);
    expect(differences[0]).toContain(src);
  });
});
