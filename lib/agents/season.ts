import "server-only";

import { z } from "zod";
import { MONTHS, type Month } from "@/lib/months";
import { getMonthWeather, resolvePlaceName } from "@/lib/trip-data";
import { MAX_DESTINATIONS, type TripRequest } from "@/lib/trip-schema";
import {
  askGemini,
  describeTrip,
  weatherLines,
  type TripData,
} from "@/lib/agents/shared";

/**
 * Season agent: turns the weather data for each place into practical advice
 * for this group (how it feels, when to be out, what to pack, what to watch
 * for). The temperatures, rain and rating come from data/*.json and are
 * copied in by code; Gemini only writes the advice.
 */

/** What Gemini must return. */
const SeasonReplySchema = z.object({
  places: z
    .array(
      z.object({
        place: z.string().max(80).describe("Exact place name from the weather list"),
        feel: z
          .string()
          .max(200)
          .describe("One sentence on how this month feels there for this group, using only the temperature and rain given"),
        bestTimeOfDay: z
          .string()
          .max(150)
          .describe("When in the day to be out sightseeing, and when to rest"),
        packing: z
          .array(z.string().max(100))
          .max(6)
          .describe("2–5 things to pack for this place in this month"),
        cautions: z
          .array(z.string().max(200))
          .max(3)
          .describe("0–3 weather cautions for this group, e.g. slippery paths in rain; empty if none"),
      }),
    )
    .max(MAX_DESTINATIONS),
});

export type SeasonAdvice = {
  month: Month;
  places: {
    place: string;
    /** From the data. */
    rating: "best" | "good" | "avoid";
    temperature: string;
    rain: "low" | "medium" | "high";
    /** From Gemini. */
    feel: string;
    bestTimeOfDay: string;
    packing: string[];
    cautions: string[];
    /** From the data: months rated "best", when this month is one to avoid. */
    betterMonths: Month[];
  }[];
};

const SYSTEM = `You are the season and weather specialist in a team planning a trip in India.
Your job: practical weather advice for each place to visit, for the given month and group.

Rules:
- Use only the temperatures, rain and notes in the weather list. Never add a temperature, rainfall figure or forecast of your own.
- Think about who is travelling: plan gentle, cooler hours for elders and children.
- If the month is rated "avoid" for a place, say why in its cautions.
- If you are unsure of something, leave it out rather than guess.`;

export async function runSeasonAgent(
  trip: TripRequest,
  data: TripData,
): Promise<SeasonAdvice> {
  const reply = await askGemini({
    schema: SeasonReplySchema,
    system: SYSTEM,
    prompt: `${describeTrip(trip)}

Weather in ${trip.month} for the places to visit (from the app's data):
${weatherLines(trip, data)}

Give advice for each place to visit: ${trip.destinations.join(", ")}.`,
  });

  // Match Gemini's advice to each place by name; the numbers come from the data.
  const advice = new Map(
    reply.places.map((p) => [resolvePlaceName(p.place) ?? p.place, p]),
  );
  return {
    month: trip.month,
    places: data.seasons
      .filter((s) => trip.destinations.includes(s.place))
      .map((s) => {
        const a = advice.get(s.place);
        return {
          place: s.place,
          rating: s.rating,
          temperature: `${s.tempMinC}–${s.tempMaxC}°C`,
          rain: s.rain,
          feel: a?.feel ?? s.note,
          bestTimeOfDay: a?.bestTimeOfDay ?? "",
          packing: a?.packing ?? [],
          cautions: a?.cautions ?? [],
          betterMonths:
            s.rating === "avoid"
              ? MONTHS.filter((m) => getMonthWeather(s.place, m)?.rating === "best")
              : [],
        };
      }),
  };
}
