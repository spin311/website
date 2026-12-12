import { describe, expect, it } from "vitest";

import { sendAction } from "../components/extensions/uninstall/useUninstallAnswer";

const EMPTY = { message: "", contact: "" };
const HANDLE = { id: 1, token: "test-token" };

describe("sendAction", () => {
  it("blocks Send until a reason is picked", () => {
    expect(sendAction(null, null, EMPTY, EMPTY)).toBe("blocked");
  });

  it("lets Send confirm a saved reason when both boxes are empty", () => {
    expect(sendAction("other", HANDLE, EMPTY, EMPTY)).toBe("confirm");
  });

  it("confirms without a request when the text was already sent", () => {
    const sent = { message: "slow on startup", contact: "" };
    expect(sendAction("performance", HANDLE, sent, sent)).toBe("confirm");
  });

  it("edits the saved answer when there is new text", () => {
    const draft = { message: "", contact: "someone@example.com" };
    expect(sendAction("other", HANDLE, draft, EMPTY)).toBe("edit");
  });

  it("posts a new row when the API gave no edit token", () => {
    const draft = { message: "slow on startup", contact: "" };
    expect(sendAction("performance", "legacy", draft, EMPTY)).toBe("post");
  });
});
