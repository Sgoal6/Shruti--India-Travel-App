import "server-only";

import { z } from "zod";
import { resolvePlaceName } from "@/lib/trip-data";
import { MAX_DESTINATIONS, type TripRequest } from "@/lib/trip-schema";
import { askGemini, describeTrip } from "@/lib/agents/shared";

/**
 * Culture agent: local food that matches the group's food preference, things
 * to see that match their interests, and etiquette. It never gives festival
 * dates: any festival comes with "check dates locally".
 */

/** What Gemini must return. */
const CultureReplySchema = z.object({
  places: z
    .array(
      z.object({
        place: z.string().max(80).describe("Exact name of a place to visit"),
        dishes: z
          .array(z.string().max(120))
          .max(4)
          .describe("2–4 local dishes that match the food preference exactly"),
        sights: z
          .array(z.string().max(150))
          .max(4)
          .describe("2–4 things to see or do there that match the interests and suit the group"),
      }),
    )
    .max(MAX_DESTINATIONS),
  etiquette: z
    .array(z.string().max(200))
    .max(4)
    .describe("2–4 short tips on local customs, e.g. dress at temples"),
  festivals: z
    .array(z.string().max(150))
    .max(2)
    .describe("0–2 festivals usually held there in this month, by name only, with no dates; empty if unsure"),
});

export type CultureNotes = {
  places: { place: string; dishes: string[]; sights: string[] }[];
  etiquette: string[];
  /** Each ends with "(check dates locally)". */
  festivals: string[];
};

export const FOOD_RULE = {
  vegetarian:
    "The group is vegetarian: suggest only vegetarian dishes (no meat, fish, seafood or egg).",
  "non-vegetarian": "The group eats meat and fish: include local non-vegetarian dishes.",
  any: "The group eats everything: mix vegetarian and non-vegetarian dishes.",
} as const;

const SYSTEM = `You are the food and culture specialist in a team planning a trip in India.
Your job: local food, things to see and local customs for each place to visit.

Rules:
- Food must match the food preference exactly.
- Pick sights that match the interests and suit the group (gentle for elders and children).
- Never give festival dates or opening hours; name a festival only if you are sure it usually falls in this month.
- Never write a travel time or a price.
- If you are unsure of something, leave it out rather than guess.`;

export async function runCultureAgent(trip: TripRequest): Promise<CultureNotes> {
  const reply = await askGemini({
    schema: CultureReplySchema,
    system: SYSTEM,
    prompt: `${describeTrip(trip)}

${FOOD_RULE[trip.food]}

Give food, sights and customs for each place to visit: ${trip.destinations.join(", ")}.`,
  });

  // Keep the places to visit only, matched by name or alias.
  const byPlace = new Map(
    reply.places.map((p) => [resolvePlaceName(p.place) ?? p.place, p]),
  );
  return {
    places: trip.destinations
      .filter((place) => byPlace.has(place))
      .map((place) => ({
        place,
        dishes: byPlace.get(place)!.dishes,
        sights: byPlace.get(place)!.sights,
      })),
    etiquette: reply.etiquette,
    festivals: reply.festivals.map((name) => `${name} (check dates locally)`),
  };
}
