// Mails this week's free games to the list in Resend. It runs every hour on Thursday evening:
// Epic changes its games at 16:00 UTC (15:00 in summer) and /free-games rebuilds after that. The
// first run that finds the new Epic game makes the email, and later runs find it by its name.
import { JSON_PATH, SITE_URL } from "../../scripts/free-games/feeds.mjs";
import { runWeeklyEmail } from "../../scripts/free-games/sendWeeklyEmail.mjs";

export default async () => {
  const result = await runWeeklyEmail({
    listUrl: `${SITE_URL}${JSON_PATH}`,
    apiKey: process.env.NEWSLETTER_RESEND_KEY,
    segmentId: process.env.NEWSLETTER_SEGMENT_ID,
    from: process.env.NEWSLETTER_FROM,
    replyTo: process.env.NEWSLETTER_REPLY_TO,
    // Anything but "send" leaves a draft in Resend to read and send by hand
    isSending: process.env.NEWSLETTER_MODE === "send",
    now: Date.now(),
  });
  console.log(`weekly email: ${result}`);
};

export const config = { schedule: "20 17-20 * * 4" };
