import { google } from "@ai-sdk/google";
import {
  NoOutputGeneratedError,
  convertToModelMessages,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  type UIMessage,
} from "ai";
import { chatTools } from "@/lib/chat-tools";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { GEMINI_MODEL } from "@/lib/model";
import { buildChatSystemPrompt } from "@/lib/prompts";
import { PLACE_NAMES, getTripContext } from "@/lib/trip-data";
import {
  MAX_QUESTION_CHARS,
  QUESTION_TOO_LONG_MESSAGE,
  chatRequestSchema,
} from "@/lib/trip-schema";

/** Give Vercel enough time for an answer that uses a tool or two. */
export const maxDuration = 60;
const MODEL_TIMEOUT_MS = 50_000;
/** Answer plus at most two tool look-ups. */
const MAX_STEPS = 3;
const MAX_ANSWER_TOKENS = 800;

/**
 * POST /api/chat
 *
 * Body: { messages, trip, plan } (see chatRequestSchema in lib/trip-schema.ts).
 * Checks everything the browser sent, builds a system prompt about this trip,
 * and streams Gemini's answer back for useChat. Gemini can look up travel
 * times and weather in data/*.json with read-only tools. The API key never
 * leaves the server.
 *
 * Errors are plain text, because useChat shows the response body as the
 * error message.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return textError("The request wasn't valid JSON.", 400);
  }

  const parsed = chatRequestSchema(PLACE_NAMES).safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    // Messages problems have friendly text; anything else means the trip or
    // plan sent back from the page was changed or broken.
    return textError(
      issue.path[0] === "messages"
        ? issue.message
        : "The trip details didn't come through correctly. Plan the trip again, then ask your question.",
      400,
    );
  }
  const { trip, plan } = parsed.data;

  const checked = await safeValidateUIMessages<UIMessage>({
    messages: parsed.data.messages,
    tools: chatTools,
  });
  if (!checked.success) {
    return textError("The chat messages weren't in the expected shape.", 400);
  }
  const messages = checked.data;

  const last = messages.at(-1);
  if (last?.role !== "user") {
    return textError("Ask a question to continue the chat.", 400);
  }
  const tooLong = messages.some(
    (m) => m.role === "user" && questionText(m).length > MAX_QUESTION_CHARS,
  );
  if (tooLong) return textError(QUESTION_TOO_LONG_MESSAGE, 400);

  if (!hasGeminiKey()) return textError(MISSING_KEY_MESSAGE, 503);

  const { seasons } = getTripContext(
    [trip.startCity, ...trip.destinations],
    trip.month,
  );

  const result = streamText({
    model: google(GEMINI_MODEL),
    system: buildChatSystemPrompt(trip, plan, seasons),
    messages: await convertToModelMessages(messages, { tools: chatTools }),
    tools: chatTools,
    stopWhen: isStepCount(MAX_STEPS),
    maxOutputTokens: MAX_ANSWER_TOKENS,
    timeout: MODEL_TIMEOUT_MS,
  });

  // Errors that happen mid-stream reach the chat as this friendly text;
  // the raw error (which may echo request details) is never sent.
  return result.toUIMessageStreamResponse({ onError: describeChatError });
}

/** All the text the traveller typed in one message. */
function questionText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

function textError(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

function describeChatError(error: unknown) {
  if (NoOutputGeneratedError.isInstance(error)) {
    return "Gemini didn't send an answer. Please try again.";
  }
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return "The answer took too long. Please try again.";
  }
  return describeGeminiError(error);
}
