import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// These controls used to be clickable <div>/<span> elements, which keyboard
// and screen-reader users could not reach. Keep them real buttons.
const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

describe("keyboard-accessible controls", () => {
  it("back arrow is a labelled button", () => {
    const source = read("../components/back-arrow/BackArrow.tsx");
    expect(source).toContain("<button");
    expect(source).toContain("aria-label={text.GENERAL.back}");
    expect(source).not.toContain('className="left-arrow-button" onClick');
  });

  it("notification can be dismissed by keyboard and is announced", () => {
    const source = read("../components/notification/Notification.tsx");
    expect(source).toContain('aria-label="Dismiss notification"');
    expect(source).toContain('role={type === "error" ? "alert" : "status"}');
    expect(source).toContain("clearTimeout");
  });

  it("contact email field uses the email input type", () => {
    const source = read("../components/footer/contact/Contact.tsx");
    expect(source).toContain('type="email"');
    expect(source).toContain('autoComplete="email"');
  });
});
