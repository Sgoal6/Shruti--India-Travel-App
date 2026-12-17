import { NoObjectGeneratedError } from "ai";
import { runBudgetAgent, summariseBudget } from "@/lib/agents/budget";
import {
  WrongDayCountError,
  composeItinerary,
  type Itinerary,
} from "@/lib/agents/composer";
import { runCultureAgent } from "@/lib/agents/culture";
import { runLogisticsAgent } from "@/lib/agents/logistics";
import { runSeasonAgent } from "@/lib/agents/season";
import { getTripData } from "@/lib/agents/shared";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { GEMINI_MODEL } from "@/lib/model";
import {
  PLACE_NAMES,
  getTravelTime,
  resolvePlaceName,
} from "@/lib/trip-data";
import {
  fieldErrors,
  tripRequestSchema,
  type PlanResponse,
  type TimedTravelLeg,
  type TripPlan,
} from "@/lib/trip-schema";

/**
 * Give Vercel enough time for a full plan: the four agents run together
 * (up to 20 s), then the composer (up to 38 s). Usually about 5–25 s;
 * long trips take longer.
 */
export const maxDuration = 60;

/**
 * POST /api/plan
 *
 * Body: a TripRequest (see lib/trip-schema.ts).
 * Checks the request and looks up weather and travel times in data/*.json.
 * Then four specialist agents (season, logistics, budget, culture; see
 * lib/agents/) run at the same time, and the composer turns their advice into
 * one day-by-day plan. If an agent fails, the composer does that part itself.
 * Code then adds every travel time from the data and works out the budget
 * total. The API key never leaves the server.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "The request wasn't valid JSON." },
      { status: 400 },
    );
  }

  const parsed = tripRequestSchema(PLACE_NAMES).safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Please fix the highlighted fields.",
        fieldErrors: fieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }
  const trip = parsed.data;

  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  const data = getTripData(trip);

  // The four specialists, in parallel. A failure gives "no answer"
  // (undefined) instead of stopping the others.
  const [season, logistics, budget, culture] = await Promise.all([
    orNothing("season", runSeasonAgent(trip, data)),
    orNothing("logistics", runLogisticsAgent(trip, data)),
    orNothing("budget", runBudgetAgent(trip, data)),
    orNothing("culture", runCultureAgent(trip)),
  ]);

  let itinerary: Itinerary;
  try {
    itinerary = await composeItinerary(trip, data, {
      season,
      logistics,
      budget,
      culture,
    });
  } catch (error) {
    return Response.json(
      { error: describePlanError(error, trip.days) },
      { status: 502 },
    );
  }

  const summary = summariseBudget(itinerary.budget, trip.budgetInr);
  const response: PlanResponse = {
    plan: {
      ...addTravelTimes(itinerary, trip.startCity),
      budget: summary.items,
    },
    budget: summary.summary,
    model: GEMINI_MODEL,
  };
  return Response.json(response);
}

/**
 * Waits for one agent. If it fails or runs out of time, notes which one in
 * the server log (the error's type only, never its details) and returns
 * undefined, so the plan carries on without it.
 */
async function orNothing<T>(name: string, work: Promise<T>): Promise<T | undefined> {
  try {
    return await work;
  } catch (error) {
    console.warn(
      `Planner agent "${name}" gave no answer (${error instanceof Error ? error.name : "unknown error"}).`,
    );
    return undefined;
  }
}

/**
 * Gives every journey in the plan its travel time from the data, with the
 * source. Gemini's place names are matched by name or alias; anything that
 * can't be worked out says "check locally" instead of guessing.
 *
 * Also fixes journeys written backwards: on Day 1 a journey involving the
 * start city leaves from it, and on the last day it goes back to it.
 */
function addTravelTimes(plan: Itinerary, startCity: string): TripPlan {
  const lastDay = plan.days.length;
  return {
    ...plan,
    days: plan.days.map((day, index) => ({
      ...day,
      travel: day.travel.map((leg): TimedTravelLeg => {
        let from = resolvePlaceName(leg.from);
        let to = resolvePlaceName(leg.to);
        const backwards =
          (index === 0 && to === startCity) ||
          (index === lastDay - 1 && from === startCity);
        if (backwards) [from, to] = [to, from];
        const time =
          from && to && from !== to
            ? getTravelTime(from, to, leg.mode)
            : { available: false as const, reason: "place not in the data" };
        if (!time.available) {
          return {
            from: from ?? leg.from,
            to: to ?? leg.to,
            mode: leg.mode,
            hours: "check locally",
            source: "none",
          };
        }
        const hours =
          time.hoursMin === time.hoursMax
            ? `${time.hoursMin} h`
            : `${time.hoursMin}–${time.hoursMax} h`;
        return {
          from: from ?? leg.from,
          to: to ?? leg.to,
          mode: leg.mode,
          hours,
          source: time.source,
        };
      }),
    })),
  };
}

/**
 * A friendly message for anything that goes wrong when composing the plan.
 * There's no limit on days, so a very long trip can be too much for one
 * reply: then the message suggests fewer days.
 */
function describePlanError(error: unknown, days: number) {
  const longTrip = days > LONG_TRIP_DAYS;
  if (error instanceof WrongDayCountError) {
    return error.written < error.asked && longTrip
      ? `Gemini only managed ${error.written} of the ${error.asked} days. Long trips are hard to plan in one go: try again, or plan fewer days.`
      : "Gemini's reply didn't come back in the plan format. Please try again.";
  }
  if (NoObjectGeneratedError.isInstance(error)) {
    return longTrip
      ? "This trip is too long to plan in one go. Try again, or plan fewer days."
      : "Gemini's reply didn't come back in the plan format. Please try again.";
  }
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return longTrip
      ? "This trip is too long to plan in one go: the planner ran out of time. Try again, or plan fewer days."
      : "The planner took too long to answer. Please try again.";
  }
  return describeGeminiError(error);
}

/** Past this many days, a failed plan suggests planning fewer days. Not a limit. */
const LONG_TRIP_DAYS = 14;
