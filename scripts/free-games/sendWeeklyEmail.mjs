// One run of the weekly email: reads the published list and creates the broadcast in Resend.
import { emailName, hasTodaysEpicGame, weeklyEmail } from "./weeklyEmail.mjs";

const RESEND_URL = "https://api.resend.com/broadcasts";
const TIMEOUT_MS = 8_000;
// The last run of the evening mails the list even if Epic had nothing new
const LAST_RUN_HOUR_UTC = 20;
const FRESH_MS = 36 * 3_600_000;

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json();
}

/**
 * @param {{ readList: () => Promise<any>, apiKey?: string, segmentId?: string, from?: string, replyTo?: string, isSending: boolean, now: number }} options
 * @returns {Promise<string>} What happened, for the function's log.
 */
export async function runWeeklyEmail({ readList, apiKey, segmentId, from, replyTo, isSending, now }) {
  if (!apiKey || !segmentId || !from) return "off, its environment variables aren't set";

  const headers = { authorization: `Bearer ${apiKey}`, "content-type": "application/json" };
  const name = emailName(now);
  const { data: broadcasts } = await fetchJson(`${RESEND_URL}?limit=100`, { headers });
  if (broadcasts.some((broadcast) => broadcast.name === name)) return `${name} already exists`;

  const list = await readList();
  if (now - Date.parse(list.updatedAt) > FRESH_MS) {
    throw new Error(`the list is from ${list.updatedAt}, so no email was made`);
  }
  const isLastRun = new Date(now).getUTCHours() >= LAST_RUN_HOUR_UTC;
  if (!isLastRun && !hasTodaysEpicGame(list, now)) return "waiting for Epic's new game";

  const email = weeklyEmail(list, now);
  if (!email) return "no games to list this week";

  await fetchJson(RESEND_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      segment_id: segmentId,
      name,
      from,
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...email,
      send: isSending,
    }),
  });
  return isSending ? `${name} sent` : `${name} is a draft in Resend`;
}
