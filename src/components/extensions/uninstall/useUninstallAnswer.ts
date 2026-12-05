import { useCallback, useRef, useState } from "react";

import { UninstallOpenBody } from "../../../types/ComponentTypes";
import { AnswerHandle, ApiError, postAnswer, putAnswer } from "./uninstallApi";
import { ReasonCode, STORED_REASON } from "./uninstallReasons";

type Handle = AnswerHandle | "legacy" | null;
export type AnswerStatus = "idle" | "saved" | "sent" | "error";

/** What was last sent to the API, so Send knows whether anything changed. */
type Sent = { message: string; contact: string };

/** The API answers these when an answer can no longer be edited. */
const EXPIRED_STATUSES = [404, 410];

const NOTHING_SENT: Sent = { message: "", contact: "" };

/**
 * One answer per page visit: the first tap creates it, later taps and Send edit it.
 * While the API still answers with the old plain string ("legacy"), later taps only
 * change the selection and Send posts the full answer as a new row.
 */
export function useUninstallAnswer(base: UninstallOpenBody) {
  const [selected, setSelected] = useState<ReasonCode | null>(null);
  const [handle, setHandle] = useState<Handle>(null);
  const [sent, setSent] = useState<Sent>(NOTHING_SENT);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<AnswerStatus>("idle");
  const [isBusy, setIsBusy] = useState(false);
  // State updates land after the event; the ref also stops two taps in one tick.
  const busyRef = useRef(false);

  const run = useCallback(async (action: () => Promise<void>) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setIsBusy(true);
    try {
      await action();
    } catch {
      setStatus("error");
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  }, []);

  const fullBody = (code: ReasonCode, text: Sent) => ({
    extension_name: base.extension_name,
    reason: STORED_REASON[code],
    reason_code: code,
    version: base.version,
    browser: base.browser,
    lang: base.lang,
    installed: base.installed,
    contact: text.contact,
    message: text.message,
  });

  /**
   * Edits the saved answer. The API refuses an edit after an hour (410) or when it
   * no longer knows the answer (404); then the current answer is posted as a new row
   * and its id and token replace the old ones, as in the legacy path.
   */
  const edit = async (h: AnswerHandle, code: ReasonCode, text: Sent) => {
    try {
      await putAnswer(h, {
        token: h.token,
        reason: STORED_REASON[code],
        reason_code: code,
        message: text.message,
        contact: text.contact,
      });
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        !EXPIRED_STATUSES.includes(error.status)
      ) {
        throw error;
      }
      setHandle(await postAnswer(fullBody(code, text)));
    }
  };

  const selectReason = (code: ReasonCode) =>
    run(async () => {
      if (code === selected) {
        return;
      }
      if (handle === null) {
        setHandle(await postAnswer(fullBody(code, NOTHING_SENT)));
      } else if (handle !== "legacy") {
        await edit(handle, code, sent);
      }
      setSelected(code);
      setStatus("saved");
    });

  const send = () =>
    run(async () => {
      if (selected === null) {
        return;
      }
      const draft = { message, contact };
      if (handle === null || handle === "legacy") {
        const result = await postAnswer(fullBody(selected, draft));
        setHandle(result);
      } else {
        await edit(handle, selected, draft);
      }
      setSent(draft);
      setStatus("sent");
    });

  const canSend =
    selected !== null &&
    !isBusy &&
    (message !== sent.message || contact !== sent.contact);

  return {
    selected,
    isBusy,
    status,
    message,
    contact,
    canSend,
    setMessage,
    setContact,
    selectReason,
    send,
  };
}
