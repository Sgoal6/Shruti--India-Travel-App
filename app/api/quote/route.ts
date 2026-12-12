import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { GEMINI_MODEL } from "@/lib/model";

/**
 * POST /api/quote
 *
 * Asks Gemini for one short, inspiring quote about travel: a friendly way to
 * check the connection from the landing page. POST, so it only runs when
 * someone clicks the button (never on prefetch or at build time).
 */
export async function POST() {
  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  try {
    const { text } = await generateText({
      model: google(GEMINI_MODEL),
      system:
        "You share quotes. Reply with one short, well-known, inspiring quote about travel or exploring, then \" — \" and who said it. If you're not sure who said it, write \"Unknown\". Pick a different quote each time. No preamble.",
      prompt: "Give me a quote.",
      maxOutputTokens: 120,
    });
    return Response.json({ quote: text.trim(), model: GEMINI_MODEL });
  } catch (error) {
    return Response.json(
      { error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}
