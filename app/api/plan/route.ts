import { google } from "@ai-sdk/google";
import { NoObjectGeneratedError, Output, generateText } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { GEMINI_MODEL } from "@/lib/model";
import {
  PLACE_NAMES,
  getTravelTime,
  getTripContext,
  resolvePlaceName,
} from "@/lib/trip-data";
import {
  TripPlanSchema,
  fieldErrors,
  tripRequestSchema,
  type BudgetItem,
  type BudgetSummary,
  type ModelTripPlan,
  type PlanResponse,
  type TimedTravelLeg,
  type TripPlan,
  type TripRequest,
} from "@/lib/trip-schema";

/** Give Vercel enough time for a full plan (Gemini usually takes 10–30 s). */
export const maxDuration = 60;
const MODEL_TIMEOUT_MS = 55_000;

/**
 * POST /api/plan
 *
 * Body: a TripRequest (see lib/trip-schema.ts).
 * Checks the request, looks up travel times and seasons in data/*.json,
 * asks Gemini for a structured day-by-day plan, then adds every travel time
 * from the data (Gemini never writes one) and works out the budget total and
 * whether it fits. The API key never leaves the server.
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

  try {
    const { output: plan } = await generateText({
      model: google(GEMINI_MODEL),
      output: Output.object({ schema: TripPlanSchema }),
      system: SYSTEM_PROMPT,
      prompt: buildPrompt(trip),
      timeout: MODEL_TIMEOUT_MS,
    });

    const budget = summariseBudget(plan.budget, trip.budgetInr);
    const response: PlanResponse = {
      plan: { ...addTravelTimes(plan, trip.startCity), budget: budget.items },
      budget: budget.summary,
      model: GEMINI_MODEL,
    };
    return Response.json(response);
  } catch (error) {
    return Response.json(
      { error: describePlanError(error) },
      { status: 502 },
    );
  }
}

const SYSTEM_PROMPT = `You are a careful travel planner for trips in India.
You write short, realistic day-by-day plans for families and groups.

Rules:
- For each journey, give only from, to and mode. Never write a travel time anywhere: the app adds every time from its own data.
- Use the exact place names from the travel-time table, and only a mode the table lists for that journey. If the traveller prefers trains but a journey has no train, use bus or road.
- Use the travel-time table to keep each day realistic: travel plus sightseeing must fit in the day. A journey longer than about 10 hours should be overnight. Plan gentle days when there are elders or children.
- Food ideas must match the food preference exactly. For vegetarians, suggest only vegetarian dishes.
- All costs are rough estimates in Indian rupees (₹) for the whole group, as a low–high range. Use typical prices for the month of travel.
- Choose train classes, stays and transport that fit the budget.
- If you are unsure of something, say so in a tip instead of making it up.`;

/** The trip details plus the matching rows from data/*.json. */
function buildPrompt(trip: TripRequest) {
  const places = [trip.startCity, ...trip.destinations];
  const { seasons, routes } = getTripContext(places, trip.month);
  const { adults, children, elders } = trip.travellers;

  const seasonLines = seasons.map(
    (s) =>
      `- ${s.place} (${s.region}): ${s.rating}; ${s.tempMinC}–${s.tempMaxC}°C; rain ${s.rain}. ${s.note}`,
  );
  const routeLines = routes.map(
    (r) =>
      `- ${r.from} ↔ ${r.to} by ${r.mode}: ${r.hoursMin}–${r.hoursMax} h (${r.source === "timetable" ? "timetable data" : "estimated from distance"})`,
  );
  // Only warn about places the group visits; the start city is just home.
  const avoid = seasons
    .filter((s) => s.rating === "avoid" && trip.destinations.includes(s.place))
    .map((s) => s.place);

  return `Plan this trip.

Trip details:
- Start city: ${trip.startCity}
- Places to visit: ${trip.destinations.join(", ")}
- Days: ${trip.days}. Write exactly ${trip.days} days, Day 1 to Day ${trip.days}, spent at the places to visit. If the start city is far away, travel there overnight before Day 1 and travel home after Day ${trip.days}; mention this in Day 1 and Day ${trip.days}.
- Travellers: ${adults} adults, ${children} children, ${elders} elders (${adults + children + elders} in total)
- Month: ${trip.month}
- Getting around: ${trip.transport === "mix" ? "a mix of bus and train" : `${trip.transport} where possible`}
- Total budget: ₹${trip.budgetInr.toLocaleString("en-IN")} for the whole group
- Food preference: ${trip.food}
- Interests: ${trip.interests.length > 0 ? trip.interests.join(", ") : "none given"}

Season and typical weather in ${trip.month} (from data):
${seasonLines.join("\n")}

Travel-time table (worked out by the app from its data; each journey works both ways; a mode that isn't listed isn't possible):
${routeLines.length > 0 ? routeLines.join("\n") : "- (no journeys could be worked out for these places)"}

Budget: give 4–6 items, such as travel to and from ${trip.startCity}, local transport, stays, food, and entry tickets or activities. Don't add a total; it is worked out separately.
${avoid.length > 0 ? `\nWarning: ${trip.month} is a month to avoid for ${avoid.join(", ")}. Say why in the first tip, and suggest a better month from the data if you can.` : ""}`;
}

/**
 * Gives every journey in the plan its travel time from the data, with the
 * source. Gemini's place names are matched by name or alias; anything that
 * can't be worked out says "check locally" instead of guessing.
 *
 * Also fixes journeys written backwards: on Day 1 a journey involving the
 * start city leaves from it, and on the last day it goes back to it.
 */
function addTravelTimes(plan: ModelTripPlan, startCity: string): TripPlan {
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
 * Adds up the budget items and decides whether the trip fits the budget.
 * Done in code, not by the model, so the maths is always right.
 */
function summariseBudget(items: BudgetItem[], budgetInr: number) {
  // Tidy the model's numbers: no negatives, and min never above max.
  const tidy = items.map((item) => {
    const a = Math.max(0, Math.round(item.minInr));
    const b = Math.max(0, Math.round(item.maxInr));
    return { ...item, minInr: Math.min(a, b), maxInr: Math.max(a, b) };
  });
  const totalMinInr = tidy.reduce((sum, item) => sum + item.minInr, 0);
  const totalMaxInr = tidy.reduce((sum, item) => sum + item.maxInr, 0);
  const fit: BudgetSummary["fit"] =
    totalMaxInr <= budgetInr
      ? "fits"
      : totalMinInr <= budgetInr
        ? "tight"
        : "over";

  return {
    items: tidy,
    summary: { totalMinInr, totalMaxInr, budgetInr, fit },
  };
}

/** A friendly message for anything that goes wrong in the model call. */
function describePlanError(error: unknown) {
  if (NoObjectGeneratedError.isInstance(error)) {
    return "Gemini's reply didn't come back in the plan format. Please try again.";
  }
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return "The planner took too long to answer. Please try again.";
  }
  return describeGeminiError(error);
}
