import { describe, expect, it } from "vitest";

import { computerLink, phoneOf } from "../helpers/phone";

const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";

describe("phoneOf", () => {
  it.each([
    [
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/140 Mobile",
      5,
      "android",
    ],
    ["Mozilla/5.0 (Android 15; Mobile; rv:146.0) Firefox/146.0", 5, "android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5, "ios"],
    [MAC, 5, "ios"],
    [MAC, 0, null],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140", 10, null],
    ["Mozilla/5.0 (X11; Linux x86_64) Firefox/146.0", 0, null],
  ])("%s with %i touch points is %s", (userAgent, maxTouchPoints, phone) => {
    expect(phoneOf({ userAgent, maxTouchPoints })).toBe(phone);
  });
});

it("tags the link to open on a computer", () => {
  expect(
    computerLink("https://svitspindler.com", "/pl/free-game-claimer"),
  ).toBe("https://svitspindler.com/pl/free-game-claimer?utm_source=phone");
});
