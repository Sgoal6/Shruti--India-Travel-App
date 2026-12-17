import "server-only";

import { google } from "@ai-sdk/google";
import { Output, generateText } from "ai";
import type { z } from "zod";
import { GEMINI_MODEL } from "@/lib/model";
import { getTripContext } from "@/lib/trip-data";
import { describeTransport, type TripRequest } from "@/lib/trip-schema";

/**
 * What every planner agent shares: the trip details, the matching rows from
 * data/*.json, and one helper that asks Gemini for a reply in a fixed,
 * Zod-checked shape. Server-only: the agents run inside POST /api/plan.
 */

/** Each agent gets this long; they run at the same time, before the composer. */
export const AGENT_TIMEOUT_MS = 20_000;

/** Weather for each place in the trip's month, and the travel-time table. */
export type TripData = ReturnType<typeof getTripContext>;

export function getTripData(trip: TripRequest): TripData {
  return getTripContext([trip.startCity, ...trip.destinations], trip.month, {
    flights: trip.transport === "flight",
  });
}

/** The trip details, written the same way for every agent. */
export function describeTrip(trip: TripRequest): string {
  const { adults, children, elders } = trip.travellers;
  return `Trip details:
- Start city: ${trip.startCity} (the group lives here; they only leave from and return to it)
- Places to visit: ${trip.destinations.join(", ")}
- Days: ${trip.days}
- Travellers: ${adults} adults, ${children} children, ${elders} elders (${adults + children + elders} in total)
- Month: ${trip.month}
- Getting around: ${describeTransport(trip.transport)}
- Total budget: ₹${trip.budgetInr.toLocaleString("en-IN")} for the whole group
- Food preference: ${trip.food}
- Interests: ${trip.interests.length > 0 ? trip.interests.join(", ") : "none given"}`;
}

/** The weather rows for the places to visit (not the start city). */
export function weatherLines(trip: TripRequest, data: TripData): string {
  const lines = data.seasons
    .filter((s) => trip.destinations.includes(s.place))
    .map(
      (s) =>
        `- ${s.place} (${s.region}): ${s.rating === "avoid" ? "not a good time to visit (rated avoid)" : `${s.rating} time to visit`}; ${s.tempMinC}–${s.tempMaxC}°C; rain ${s.rain}. ${s.note}`,
    );
  return lines.join("\n");
}

/** The travel-time table, as the planner shows it to Gemini. */
export function routeLines(data: TripData): string {
  if (data.routes.length === 0) {
    return "- (no journeys could be worked out for these places)";
  }
  return data.routes
    .map(
      (r) =>
        `- ${r.from} ↔ ${r.to} by ${r.mode}: ${r.hoursMin}–${r.hoursMax} h (${r.source === "timetable" ? "timetable data" : "estimated from distance"})`,
    )
    .join("\n");
}

/**
 * One Gemini call whose reply must match `schema` (checked by the AI SDK
 * with Zod). Throws if the call fails, times out or the reply doesn't fit.
 */
export async function askGemini<Schema extends z.ZodType>({
  schema,
  system,
  prompt,
  timeoutMs = AGENT_TIMEOUT_MS,
}: {
  schema: Schema;
  system: string;
  prompt: string;
  timeoutMs?: number;
}): Promise<z.infer<Schema>> {
  const { output } = await generateText({
    model: google(GEMINI_MODEL),
    output: Output.object({ schema }),
    system,
    prompt,
    timeout: timeoutMs,
  });
  return output as z.infer<Schema>;
}
