import {
  UninstallBody,
  UninstallEditBody,
  UninstallOpenBody,
} from "../../../types/ComponentTypes";

export type AnswerHandle = { id: number; token: string };

/** A failed request, with the HTTP status so callers can tell an expired answer (404, 410) from other failures. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const apiHost = () => import.meta.env.VITE_API_HOST ?? "";

async function send(
  path: string,
  method: "POST" | "PUT",
  body: unknown,
): Promise<Response> {
  const response = await fetch(`${apiHost()}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new ApiError(
      `${method} ${path} answered ${response.status}`,
      response.status,
    );
  }
  return response;
}

function isHandle(value: unknown): value is AnswerHandle {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "number" && typeof candidate.token === "string"
  );
}

/** "legacy" means the API still answers with the old plain string and gives no edit token. */
export async function postAnswer(
  body: UninstallBody,
): Promise<AnswerHandle | "legacy"> {
  const response = await send("/uninstall", "POST", body);
  const json: unknown = await response.json().catch(() => null);
  return isHandle(json) ? { id: json.id, token: json.token } : "legacy";
}

export async function putAnswer(
  handle: AnswerHandle,
  body: UninstallEditBody,
): Promise<void> {
  await send(`/uninstall/${handle.id}`, "PUT", body);
}

export async function postOpen(body: UninstallOpenBody): Promise<void> {
  await send("/uninstall/open", "POST", body);
}
