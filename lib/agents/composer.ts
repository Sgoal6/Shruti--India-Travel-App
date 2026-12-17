import "server-only";

import {
  TripPlanSchema,
  type ModelTripPlan,
  type TripRequest,
} from "@/lib/trip-schema";
import type { BudgetEstimate } from "@/lib/agents/budget";
import { FOOD_RULE, type CultureNotes } from "@/lib/agents/culture";
import type { LogisticsPlan } from "@/lib/agents/logistics";
import type { SeasonAdvice } from "@/lib/agents/season";
import {
  askGemini,
  describeTrip,
  routeLines,
  weatherLines,
  type TripData,
} from "@/lib/agents/shared";

/**
 * Composer: turns the four specialists' advice into one day-by-day Itinerary,
 * in the shape the page already shows. Any specialist may be missing (it
 * failed or ran out of time): the composer then does that part itself from
 * the data, and a tip says which part is simpler this time.
 *
 * The journeys from the logistics agent and the budget items from the budget
 * agent are copied in by code, so the composer can't change them. Travel
 * times are added later by POST /api/plan, as before.
 */

/** The itinerary as Gemini returns it: journeys without times. */
export type Itinerary = ModelTripPlan;

export type SpecialistAdvice = {
  season?: SeasonAdvice;
  logistics?: LogisticsPlan;
  budget?: BudgetEstimate;
  culture?: CultureNotes;
};

/** Thrown when the composer's plan doesn't have the number of days asked for. */
export class WrongDayCountError extends Error {
  name = "WrongDayCountError";
  written: number;
  asked: number;
  constructor(written: number, asked: number) {
    super(`The composer wrote ${written} days instead of ${asked}.`);
    this.written = written;
    this.asked = asked;
  }
}

/**
 * The composer gets longer than the agents: it writes the whole plan, and
 * long trips take longer. Agents (20 s) plus composer stay within the
 * route's 60 s.
 */
export const COMPOSER_TIMEOUT_MS = 38_000;
const MAX_TIPS = 10; // the page accepts up to 10

/** What the traveller sees when a specialist didn't answer. */
export const MISSING_NOTICE: Record<keyof SpecialistAdvice, string> = {
  season: "The weather specialist didn't answer this time, so the weather advice is simpler.",
  logistics: "The route specialist didn't answer this time, so the route was planned more simply.",
  budget: "The budget specialist didn't answer this time, so the budget is a simpler estimate.",
  culture: "The food and culture specialist didn't answer this time, so food and sightseeing ideas are simpler.",
};

const SYSTEM = `You are the lead travel planner in a team planning a trip in India.
Specialists have sent you their advice. Combine it into one short, realistic day-by-day plan for this family or group.

Rules:
- Follow the specialists' advice; don't contradict it. Where a specialist didn't answer, do that part yourself from the data given.
- Never write a travel time or journey length anywhere, not even in tips or activities: the app adds every time, with its source, next to each journey.
- Use the exact place names given.
- Each day: a short title, 2–4 activities (at sensible times of day for the weather), 1–3 food ideas, and where to stay tonight.
- Food ideas must match the food preference exactly.
- Plan gentle days when there are elders or children.
- Activities and tips must suit the weather the season specialist describes. If a place is rated "avoid" this month (for example rough sea in the monsoon), keep everyone out of the sea and away from risky spots, and don't call it a good or popular time to visit.
- Tips: 3–5 short tips drawn from the specialists (weather cautions and packing, route notes, ways to save, customs, festivals with "check dates locally"). If a place is rated "avoid" this month, the first tip says why and names the better months given.
- If you are unsure of something, say so in a tip instead of making it up.`;

function seasonSection(trip: TripRequest, data: TripData, season?: SeasonAdvice) {
  if (!season) {
    return `SEASON: no answer from the weather specialist. Use this weather data yourself:\n${weatherLines(trip, data)}`;
  }
  const lines = season.places.map((p) => {
    const better = p.betterMonths.length > 0 ? ` Better months: ${p.betterMonths.join(", ")}.` : "";
    return `- ${p.place}: ${p.rating === "avoid" ? "not a good time to visit (rated avoid)" : `${p.rating} time to visit`}; ${p.temperature}; rain ${p.rain}. ${p.feel} Best time of day: ${p.bestTimeOfDay} Pack: ${p.packing.join(", ")}. Cautions: ${p.cautions.join("; ") || "none"}.${better}`;
  });
  return `SEASON (from the weather specialist; the numbers are from the app's data):\n${lines.join("\n")}`;
}

function logisticsSection(trip: TripRequest, data: TripData, logistics?: LogisticsPlan) {
  if (!logistics) {
    return `LOGISTICS: no answer from the route specialist. Choose the journeys yourself (from, to and mode only) using this travel-time table; a mode that isn't listed isn't possible. If the start city is far away, the group travels overnight before Day 1 (put that journey in Day 1) and travels home after Day ${trip.days} (put that journey in Day ${trip.days}). Journeys longer than about 10 hours should be overnight; flights never are.${trip.transport === "flight" ? " The traveller chose flights: fly the long journeys the table lists a flight for, and use train or road for short hops." : ""}\n${routeLines(data)}`;
  }
  const days = logistics.days.map((d) => {
    const travel = d.travel
      .map((l) => `${l.from} → ${l.to} by ${l.mode}${l.overnight ? " (overnight)" : ""}, ${l.hours}`)
      .join("; ");
    return `- Day ${d.day}: ${travel || "no travel"}. Sleep: ${d.sleepAt}. Pace: ${d.pace}`;
  });
  return `LOGISTICS (from the route specialist; use exactly these journeys on these days; the times are from the app's data and are for your judgement only, don't write them):
Order: ${logistics.order.join(" → ")}
${days.join("\n")}
Notes: ${logistics.notes.join(" | ")}`;
}

function budgetSection(trip: TripRequest, budget?: BudgetEstimate) {
  if (!budget) {
    return `BUDGET: no answer from the budget specialist. Write 4–6 budget items yourself: rough ₹ low–high ranges for the whole group, using typical prices for ${trip.month} (travel to and from ${trip.startCity}, local transport, stays, food, entry tickets or activities). Choose stays and transport that fit ₹${trip.budgetInr.toLocaleString("en-IN")}.`;
  }
  const items = budget.items.map(
    (i) => `- ${i.item}: ₹${i.minInr.toLocaleString("en-IN")}–${i.maxInr.toLocaleString("en-IN")}`,
  );
  const s = budget.summary;
  return `BUDGET (from the budget specialist; copy these items exactly into the budget):
${items.join("\n")}
Total: ₹${s.totalMinInr.toLocaleString("en-IN")}–${s.totalMaxInr.toLocaleString("en-IN")} against ₹${s.budgetInr.toLocaleString("en-IN")}: ${s.fit}. Choose stays to match.
Ways to save: ${budget.savingTips.join(" | ")}`;
}

function cultureSection(trip: TripRequest, culture?: CultureNotes) {
  if (!culture) {
    return `CULTURE: no answer from the food and culture specialist. Choose local food and sights yourself. ${FOOD_RULE[trip.food]}`;
  }
  const places = culture.places.map(
    (p) => `- ${p.place}: dishes: ${p.dishes.join(", ")}. Sights: ${p.sights.join("; ")}`,
  );
  return `CULTURE (from the food and culture specialist):
${places.join("\n")}
Customs: ${culture.etiquette.join(" | ")}
Festivals: ${culture.festivals.join(" | ") || "none named"}`;
}

export async function composeItinerary(
  trip: TripRequest,
  data: TripData,
  advice: SpecialistAdvice,
): Promise<Itinerary> {
  const reply = await askGemini({
    schema: TripPlanSchema,
    system: SYSTEM,
    timeoutMs: COMPOSER_TIMEOUT_MS,
    prompt: `${describeTrip(trip)}

Write exactly ${trip.days} days, Day 1 to Day ${trip.days}.

${seasonSection(trip, data, advice.season)}

${logisticsSection(trip, data, advice.logistics)}

${budgetSection(trip, advice.budget)}

${cultureSection(trip, advice.culture)}`,
  });

  if (reply.days.length !== trip.days) {
    throw new WrongDayCountError(reply.days.length, trip.days);
  }

  // Say which parts are simpler, first, so they're never cut off.
  const notices = (Object.keys(MISSING_NOTICE) as (keyof SpecialistAdvice)[])
    .filter((name) => !advice[name])
    .map((name) => MISSING_NOTICE[name]);

  return {
    days: reply.days.map((day, index) => ({
      ...day,
      day: index + 1,
      // The route specialist's journeys, exactly; times are added later.
      travel: advice.logistics
        ? advice.logistics.days[index].travel.map(({ from, to, mode }) => ({ from, to, mode }))
        : day.travel,
    })),
    // The budget specialist's items, exactly; totals are worked out later.
    budget: advice.budget ? advice.budget.items : reply.budget,
    tips: [...notices, ...reply.tips].slice(0, MAX_TIPS),
  };
}
