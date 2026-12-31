export type EmailListError =
  | "invalid_email"
  | "try_later"
  | "expired"
  | "unavailable";

const KNOWN_ERRORS: readonly string[] = [
  "invalid_email",
  "try_later",
  "expired",
];

const apiHost = () => import.meta.env.VITE_API_HOST ?? "";

/** Null when it worked. The API names the problem in `Message`; anything else counts as unavailable. */
async function post(
  path: string,
  body: Record<string, string | boolean>,
): Promise<EmailListError | null> {
  try {
    const response = await fetch(`${apiHost()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      return null;
    }
    const answer = (await response.json()) as { Message?: string } | null;
    const code = answer?.Message ?? "";
    return KNOWN_ERRORS.includes(code)
      ? (code as EmailListError)
      : "unavailable";
  } catch {
    return "unavailable";
  }
}

/**
 * Asks for a confirmation email. `projects` also asks for news about new projects, and
 * `website` is the hidden field only bots fill.
 */
export const signUp = (email: string, projects: boolean, website: string) =>
  post("/newsletter", { email, projects, website });

export const confirmSignUp = (token: string) =>
  post("/newsletter/confirm", { token });

/** The token in a confirmation link's #hash, or null for a normal visit. */
export function confirmToken(hash: string): string | null {
  const token = hash.replace(/^#/, "");
  return /^[\w-]+\.\d+\.[\w-]+$/.test(token) ? token : null;
}
