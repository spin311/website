import { afterEach, describe, expect, it, vi } from "vitest";

import { confirmToken, signUp } from "../components/email-list/emailListApi";
import { getPageMeta, PRERENDER_PATHS } from "../seo/routes";

describe("the email sign-up page", () => {
  it("is prerendered and kept out of search results", () => {
    expect(PRERENDER_PATHS).toContain("/free-games/email");
    expect(getPageMeta("/free-games/email").noindex).toBe(true);
  });
});

describe("a confirmation link", () => {
  it("is told apart from a normal #section link", () => {
    expect(confirmToken("#YUBiLmM.1798800000.ab-c_D")).toBe(
      "YUBiLmM.1798800000.ab-c_D",
    );
    expect(confirmToken("#contact")).toBeNull();
    expect(confirmToken("")).toBeNull();
  });
});

describe("the answer to a sign-up", () => {
  afterEach(() => vi.unstubAllGlobals());

  const answer = (response: () => Promise<Response>) => {
    vi.stubGlobal("fetch", response);
    return signUp("a@b.com", false, "");
  };

  it("sends the choice about new projects as it was made", async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(init.body as string));
      return Promise.resolve(new Response(null, { status: 202 }));
    });
    await signUp("a@b.com", true, "");
    await signUp("a@b.com", false, "");
    expect(bodies).toEqual([
      { email: "a@b.com", projects: true, website: "" },
      { email: "a@b.com", projects: false, website: "" },
    ]);
  });

  it("is null when it worked and else names the problem", async () => {
    expect(
      await answer(() => Promise.resolve(new Response(null, { status: 202 }))),
    ).toBeNull();
    expect(
      await answer(() =>
        Promise.resolve(
          Response.json({ Message: "try_later" }, { status: 429 }),
        ),
      ),
    ).toBe("try_later");
  });

  it("is unavailable for anything unexpected", async () => {
    for (const response of [
      () => Promise.resolve(new Response("oops", { status: 500 })),
      () => Promise.resolve(Response.json({ Message: "?" }, { status: 503 })),
      () => Promise.reject(new TypeError("offline")),
    ]) {
      expect(await answer(response)).toBe("unavailable");
    }
  });
});
