import "server-only";

import { z } from "zod";
import {
  getTravelTime,
  resolvePlaceName,
  type TravelMode,
} from "@/lib/trip-data";
import {
  MAX_DAYS,
  MAX_DESTINATIONS,
  type TripRequest,
} from "@/lib/trip-schema";
import {
  askGemini,
  describeTrip,
  routeLines,
  type TripData,
} from "@/lib/agents/shared";

/**
 * Logistics agent: decides the order of places, where the group sleeps each
 * night and which journeys happen on which day. Gemini never writes a travel
 * time: code checks every journey against data/*.json, swaps in a possible
 * mode if Gemini picked one that doesn't exist, and attaches the time.
 */

const MODES = ["train", "bus", "road"] as const;

/** Journeys longer than this (from the data) run overnight. */
const OVERNIGHT_HOURS = 10;

const LegReplySchema = z.object({
  from: z.string().max(80).describe("Exact place name from the travel-time table"),
  to: z.string().max(80).describe("Exact place name from the travel-time table"),
  mode: z.enum(MODES).describe("A mode the travel-time table lists for this journey"),
  overnight: z.boolean().describe("True if this journey runs overnight"),
});

/** What Gemini must return. */
const LogisticsReplySchema = z.object({
  order: z
    .array(z.string().max(80))
    .max(MAX_DESTINATIONS)
    .describe("The places to visit, in the order to visit them"),
  days: z
    .array(
      z.object({
        day: z.number().int().describe("Day number, starting at 1"),
        travel: z
          .array(LegReplySchema)
          .max(3)
          .describe("Journeys made this day; empty if the group stays put"),
        sleepAt: z
          .string()
          .max(100)
          .describe('Where the group sleeps tonight: a place name, or "Overnight train" / "Overnight bus"'),
        pace: z
          .string()
          .max(150)
          .describe("How full the day is, e.g. \"travel day: keep sightseeing light\""),
      }),
    )
    .max(MAX_DAYS),
  notes: z
    .array(z.string().max(200))
    .max(4)
    .describe("1–4 practical tips, e.g. book overnight trains early"),
});

export type LogisticsLeg = {
  from: string;
  to: string;
  mode: TravelMode;
  overnight: boolean;
  /** From the data, added by code: "6–8.5 h", or "check locally". */
  hours: string;
  source: "timetable" | "estimate" | "none";
};

export type LogisticsPlan = {
  order: string[];
  days: { day: number; travel: LogisticsLeg[]; sleepAt: string; pace: string }[];
  notes: string[];
};

const SYSTEM = `You are the logistics specialist in a team planning a trip in India.
Your job: the order of places, where the group sleeps each night, and which journeys happen on which day.

Rules:
- Plan exactly the number of days given, Day 1 to the last day, spent at the places to visit.
- If the start city is far away, the group travels there overnight before Day 1: put that journey (from the start city) in Day 1's travel, and Day 1's sleepAt is the first place they stay, because the overnight journey was the night before. They travel home at the end of the last day: put that journey (to the start city) in the last day's travel; the last day's sleepAt is "Overnight train" or "Overnight bus" if that journey is overnight, otherwise the start city.
- Use only exact place names and modes from the travel-time table. Prefer the traveller's way of getting around; if a journey has no train, use bus or road.
- Never write a travel time: the app adds every time from its own data. Use the table only to keep days realistic: travel plus sightseeing must fit in the day, a journey longer than about 10 hours should be overnight, and order places to avoid going back and forth.
- For the long journeys from and to the start city, prefer the traveller's way of getting around: start (and end) at the place to visit that is easiest to reach that way, then go on by road. Avoid bus journeys longer than about 12 hours when there are elders or children.
- Plan gentle days when there are elders or children.`;

/** Modes to try, best first, when Gemini picks one the data doesn't have. */
function modePreference(trip: TripRequest, picked: TravelMode): TravelMode[] {
  const preferred: TravelMode[] =
    trip.transport === "bus" ? ["bus", "road", "train"] : ["train", "bus", "road"];
  return [picked, ...preferred.filter((m) => m !== picked)];
}

/** Checks one journey against the data and attaches its time. */
function checkLeg(
  trip: TripRequest,
  leg: z.infer<typeof LegReplySchema>,
): LogisticsLeg | undefined {
  const from = resolvePlaceName(leg.from);
  const to = resolvePlaceName(leg.to);
  if (!from || !to || from === to) return undefined; // not a real journey
  for (const mode of modePreference(trip, leg.mode)) {
    const time = getTravelTime(from, to, mode);
    if (time.available) {
      return {
        from,
        to,
        mode,
        overnight: leg.overnight || time.hoursMax > OVERNIGHT_HOURS,
        hours:
          time.hoursMin === time.hoursMax
            ? `${time.hoursMin} h`
            : `${time.hoursMin}–${time.hoursMax} h`,
        source: time.source,
      };
    }
  }
  return { from, to, mode: leg.mode, overnight: leg.overnight, hours: "check locally", source: "none" };
}

export async function runLogisticsAgent(
  trip: TripRequest,
  data: TripData,
): Promise<LogisticsPlan> {
  const reply = await askGemini({
    schema: LogisticsReplySchema,
    system: SYSTEM,
    prompt: `${describeTrip(trip)}

Travel-time table (worked out by the app from its data; each journey works both ways; a mode that isn't listed isn't possible):
${routeLines(data)}

Plan the route for exactly ${trip.days} days.`,
  });

  if (reply.days.length !== trip.days) {
    throw new Error(
      `The logistics agent planned ${reply.days.length} days instead of ${trip.days}.`,
    );
  }

  // Keep the places to visit only, in Gemini's order, then any it left out.
  const order = [
    ...new Set(
      reply.order
        .map((name) => resolvePlaceName(name))
        .filter((name): name is string => !!name && trip.destinations.includes(name)),
    ),
  ];
  for (const place of trip.destinations) if (!order.includes(place)) order.push(place);

  return {
    order,
    days: reply.days.map((day, index) => ({
      day: index + 1,
      travel: day.travel
        .map((leg) => checkLeg(trip, leg))
        .filter((leg): leg is LogisticsLeg => leg !== undefined),
      sleepAt: day.sleepAt,
      pace: day.pace,
    })),
    notes: reply.notes,
  };
}
