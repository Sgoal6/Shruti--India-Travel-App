import "server-only";

import { z } from "zod";
import placesJson from "@/data/india-places.json";
import regionsJson from "@/data/india-climate-regions.json";
import rulesJson from "@/data/travel-estimate-rules.json";
import travelTimesJson from "@/data/india-travel-times.json";
import { MONTHS, type Month } from "@/lib/months";

/**
 * Reference data: places, climate regions, travel times and the rules for
 * estimating travel times that aren't in the timetable data.
 *
 * Read from data/*.json and checked with Zod when this module loads, so a
 * typo in the data fails `npm run build` instead of producing a bad plan.
 * Server-only: the planner route and the home page (a server component)
 * import it.
 */

// ---------------------------------------------------------------------------
// Schemas for the data files

const MonthWeatherSchema = z.object({
  month: z.enum(MONTHS),
  rating: z.enum(["best", "good", "avoid"]),
  tempMinC: z.number(),
  tempMaxC: z.number(),
  rain: z.enum(["low", "medium", "high"]),
});

const RegionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  note: z.string(),
  months: z.array(MonthWeatherSchema).length(12),
});

const PlaceSchema = z.object({
  name: z.string().min(1),
  state: z.string().min(1),
  lat: z.number().min(6).max(37),
  lon: z.number().min(68).max(98),
  region: z.string().min(1),
  railway: z.boolean(),
  hill: z.boolean(),
  aliases: z.array(z.string()),
  note: z.string().optional(),
});

const RouteSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  mode: z.enum(["train", "bus", "road"]),
  hoursMin: z.number().positive(),
  hoursMax: z.number().positive(),
});

const RulesSchema = z.object({
  about: z.string(),
  detourFactor: z.object({
    road: z.number().positive(),
    rail: z.number().positive(),
    hillRoad: z.number().positive(),
    hillRail: z.number().positive(),
  }),
  averageSpeedKmh: z.object({
    road: z.number().positive(),
    bus: z.number().positive(),
    train: z.number().positive(),
    hillRoad: z.number().positive(),
    hillBus: z.number().positive(),
    hillTrain: z.number().positive(),
  }),
  hillSectionKm: z.number().min(0),
  rangeFactor: z.object({ low: z.number().positive(), high: z.number().positive() }),
  roundToHours: z.number().positive(),
  minimumHours: z.number().positive(),
  trainNeedsStationAtBothEnds: z.boolean(),
  hillRule: z.string(),
});

export type MonthWeather = z.infer<typeof MonthWeatherSchema>;
export type Region = z.infer<typeof RegionSchema>;
export type PlaceInfo = z.infer<typeof PlaceSchema>;
export type TravelMode = z.infer<typeof RouteSchema>["mode"];

const regions = z
  .object({ about: z.string(), regions: z.array(RegionSchema).min(1) })
  .parse(regionsJson).regions;
const places = z
  .object({ about: z.string(), places: z.array(PlaceSchema).min(1) })
  .parse(placesJson).places;
const timetable = z
  .object({ about: z.string(), routes: z.array(RouteSchema) })
  .parse(travelTimesJson).routes;
const rules = RulesSchema.parse(rulesJson);

// ---------------------------------------------------------------------------
// Cross-file checks: names unique, every region and route place known.

const regionById = new Map(regions.map((r) => [r.id, r]));
const placeByName = new Map<string, PlaceInfo>();
for (const place of places) {
  if (placeByName.has(place.name)) {
    throw new Error(`data/india-places.json: "${place.name}" is listed twice`);
  }
  if (!regionById.has(place.region)) {
    throw new Error(
      `data/india-places.json: ${place.name} has region "${place.region}", which isn't in data/india-climate-regions.json`,
    );
  }
  placeByName.set(place.name, place);
}
for (const route of timetable) {
  for (const name of [route.from, route.to]) {
    if (!placeByName.has(name)) {
      throw new Error(
        `data/india-travel-times.json: "${name}" is not a place in data/india-places.json`,
      );
    }
  }
  if (route.hoursMin > route.hoursMax) {
    throw new Error(
      `data/india-travel-times.json: ${route.from} → ${route.to} (${route.mode}) has hoursMin above hoursMax`,
    );
  }
}

// ---------------------------------------------------------------------------
// Places and weather

/** All places the planner knows, in data-file order. */
export const PLACE_NAMES: string[] = places.map((place) => place.name);

/** What the search box needs for each place: small, safe to send to the browser. */
export type PlaceOption = Pick<PlaceInfo, "name" | "state" | "aliases" | "region">;

export function getPlaceOptions(): PlaceOption[] {
  return places.map(({ name, state, aliases, region }) => ({
    name,
    state,
    aliases,
    region,
  }));
}

/**
 * Finds a place by its name or one of its other names, ignoring case
 * (e.g. "ernakulam" → "Kochi"). Undefined if it isn't in the data.
 */
export function resolvePlaceName(text: string): string | undefined {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return undefined;
  const place = places.find(
    (p) =>
      p.name.toLowerCase() === wanted ||
      p.aliases.some((alias) => alias.toLowerCase() === wanted),
  );
  return place?.name;
}

/** All climate regions with their month-by-month weather. */
export function getRegions(): Region[] {
  return regions;
}

/** Weather and rating for one place in one month, via its climate region. */
export function getMonthWeather(placeName: string, month: Month) {
  const place = placeByName.get(placeName);
  const region = place && regionById.get(place.region);
  const weather = region?.months.find((m) => m.month === month);
  if (!place || !region || !weather) return undefined;
  return {
    ...weather,
    place: place.name,
    state: place.state,
    region: region.name,
    note: [place.note, region.note].filter(Boolean).join(" "),
  };
}

// ---------------------------------------------------------------------------
// Travel times

export type TravelTime =
  | {
      available: true;
      hoursMin: number;
      hoursMax: number;
      /** "timetable": from india-travel-times.json; "estimate": worked out from distance. */
      source: "timetable" | "estimate";
    }
  | { available: false; reason: string };

/** Straight-line distance in km between two points (haversine formula). */
function distanceKm(a: PlaceInfo, b: PlaceInfo) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * How long a journey takes. Timetable data wins; otherwise the time is
 * estimated from distance using data/travel-estimate-rules.json.
 * Works in both directions.
 */
export function getTravelTime(
  from: string,
  to: string,
  mode: TravelMode,
): TravelTime {
  const a = placeByName.get(from);
  const b = placeByName.get(to);
  if (!a || !b) return { available: false, reason: "unknown place" };

  const known = timetable.find(
    (r) =>
      r.mode === mode &&
      ((r.from === from && r.to === to) || (r.from === to && r.to === from)),
  );
  if (known) {
    return {
      available: true,
      hoursMin: known.hoursMin,
      hoursMax: known.hoursMax,
      source: "timetable",
    };
  }

  if (mode === "train" && rules.trainNeedsStationAtBothEnds) {
    const noStation = [a, b].filter((p) => !p.railway).map((p) => p.name);
    if (noStation.length > 0) {
      return {
        available: false,
        reason: `no railway station at ${noStation.join(" or ")}`,
      };
    }
  }

  // The last stretch into each hill place is slower; the rest is normal.
  const km = distanceKm(a, b);
  const hillKm = Math.min(km, rules.hillSectionKm * (Number(a.hill) + Number(b.hill)));
  const flatKm = km - hillKm;
  const { detourFactor: df, averageSpeedKmh: sp } = rules;
  const hours =
    mode === "train"
      ? (flatKm * df.rail) / sp.train + (hillKm * df.hillRail) / sp.hillTrain
      : (flatKm * df.road) / sp[mode] +
        (hillKm * df.hillRoad) / (mode === "bus" ? sp.hillBus : sp.hillRoad);

  const round = (h: number) =>
    Math.max(rules.minimumHours, Math.round(h / rules.roundToHours) * rules.roundToHours);
  return {
    available: true,
    hoursMin: round(hours * rules.rangeFactor.low),
    hoursMax: round(hours * rules.rangeFactor.high),
    source: "estimate",
  };
}

const MODES: TravelMode[] = ["train", "bus", "road"];

/**
 * The data that matters for one trip: the weather row for every place in it
 * (in the chosen month), and the travel time for every pair of its places by
 * every mode that's possible.
 */
export function getTripContext(placeNames: string[], month: Month) {
  const unique = [...new Set(placeNames)];
  const routes: {
    from: string;
    to: string;
    mode: TravelMode;
    hoursMin: number;
    hoursMax: number;
    source: "timetable" | "estimate";
  }[] = [];
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      for (const mode of MODES) {
        const time = getTravelTime(unique[i], unique[j], mode);
        if (time.available) {
          routes.push({ from: unique[i], to: unique[j], mode, ...time });
        }
      }
    }
  }
  return {
    seasons: unique
      .map((name) => getMonthWeather(name, month))
      .filter((row) => row !== undefined),
    routes,
  };
}
