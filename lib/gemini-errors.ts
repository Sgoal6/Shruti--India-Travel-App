/**
 * Friendly messages for Gemini problems, shared by the API routes.
 * Server-only: import this from app/api/** only.
 */

export const MISSING_KEY_MESSAGE =
  "GOOGLE_GENERATIVE_AI_API_KEY is not set. Add it to .env.local (laptop) or Vercel → Settings → Environment Variables, then restart or redeploy.";

/** True when the Gemini API key is configured on the server. */
export function hasGeminiKey() {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
}

/**
 * Turns an error from a Gemini call into a message that's safe to show.
 * Uses only the HTTP status code, never the raw error, which may echo
 * request details.
 */
export function describeGeminiError(error: unknown) {
  const status = statusOf(error) ?? statusOf(lastTry(error));

  if (status === 400 || status === 401 || status === 403) {
    return "Gemini rejected the API key. Check it in Google AI Studio and paste it again.";
  }
  if (status === 404) {
    return "Gemini doesn't recognise the model in lib/model.ts. Check the model ID in Google AI Studio.";
  }
  if (status === 429) {
    return "Gemini rate limit or quota reached. Wait a minute and try again.";
  }
  if (status !== undefined && status >= 500) {
    return "Gemini is busy or having trouble right now. Please try again in a minute.";
  }
  return `Gemini call failed${status ? ` (HTTP ${status})` : ""}.`;
}

function statusOf(error: unknown): number | undefined {
  return typeof error === "object" && error !== null && "statusCode" in error
    ? Number((error as { statusCode?: number }).statusCode)
    : undefined;
}

/** The AI SDK retries a busy Gemini, then wraps the last failure in a RetryError. */
function lastTry(error: unknown): unknown {
  return typeof error === "object" && error !== null && "lastError" in error
    ? (error as { lastError?: unknown }).lastError
    : undefined;
}
