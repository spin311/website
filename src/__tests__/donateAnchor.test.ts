import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("the donate page keeps the section the extension's donation card links to", () => {
  const page = readFileSync(
    "src/components/extensions/donate/DonatePage.tsx",
    "utf8",
  );
  expect(page).toContain('id="how-to-donate"');
});
