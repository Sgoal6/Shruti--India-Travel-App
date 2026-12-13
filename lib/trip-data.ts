import "server-only";

import { z } from "zod";
import seasonsJson from "@/data/india-seasons.json";
import travelTimesJson from "@/data/india-travel-times.json";
import { MONTHS, type Month } from "@/lib/months";

/**
 * Reference data: seasons, typical weather and travel times.
 *
 * Read from data/*.json and checked with Zod when this module loads, so a
 * typo in the data fails `npm run build` instead of producing a bad plan.
 * Server-only: the planner route and the home page (a server component)
 * import it.
 */

const MonthWeatherSchema = z.object({
  month: z.enum(MONTHS),
  rating: z.enum(["best", "good", "avoid"]),
  tempMinC: z.number(),
  tempMaxC: z.number(),
  rain: z.enum(["low", "medium", "high"]),
});

const PlaceSchema = z.object({
  name: z.string().min(1),
  region: z.string().min(1),
  note: z.string(),
  months: z.array(MonthWeatherSchema).length(12),
});

const RouteSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  mode: z.enum(["train", "bus", "road"]),
  hoursMin: z.number().positive(),
  hoursMax: z.number().positive(),
});

const SeasonsFileSchema = z.object({
  about: z.string(),
  places: z.array(PlaceSchema).min(1),
});

const TravelTimesFileSchema = z.object({
  about: z.string(),
  routes: z.array(RouteSchema),
});

export type MonthWeather = z.infer<typeof MonthWeatherSchema>;
export type Place = z.infer<typeof PlaceSchema>;
export type Route = z.infer<typeof RouteSchema>;

const seasons = SeasonsFileSchema.parse(seasonsJson);
const travelTimes = TravelTimesFileSchema.parse(travelTimesJson);

// Every route must join two known places, with min ≤ max hours.
const placeNames = new Set(seasons.places.map((place) => place.name));
for (const route of travelTimes.routes) {
  for (const name of [route.from, route.to]) {
    if (!placeNames.has(name)) {
      throw new Error(
        `data/india-travel-times.json: "${name}" is not a place in data/india-seasons.json`,
      );
    }
  }
  if (route.hoursMin > route.hoursMax) {
    throw new Error(
      `data/india-travel-times.json: ${route.from} → ${route.to} (${route.mode}) has hoursMin above hoursMax`,
    );
  }
}

/** All places the planner knows, in data-file order. */
export const PLACE_NAMES: string[] = seasons.places.map((place) => place.name);

/** All places with their month-by-month weather (for the weather button). */
export function getPlaces(): Place[] {
  return seasons.places;
}

/** Weather and rating for one place in one month, or undefined if unknown. */
export function getMonthWeather(
  placeName: string,
  month: Month,
): (MonthWeather & { place: string; region: string; note: string }) | undefined {
  const place = seasons.places.find((p) => p.name === placeName);
  const weather = place?.months.find((m) => m.month === month);
  if (!place || !weather) return undefined;
  return { ...weather, place: place.name, region: place.region, note: place.note };
}

/**
 * The data that matters for one trip: the season row for every place in it
 * (in the chosen month), and every known route between any two of its places.
 * Routes work both ways, so direction doesn't matter.
 */
export function getTripContext(places: string[], month: Month) {
  const wanted = new Set(places);
  return {
    seasons: [...wanted]
      .map((name) => getMonthWeather(name, month))
      .filter((row) => row !== undefined),
    routes: travelTimes.routes.filter(
      (route) => wanted.has(route.from) && wanted.has(route.to),
    ),
  };
}
