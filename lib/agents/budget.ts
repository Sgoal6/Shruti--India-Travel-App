import "server-only";

import { z } from "zod";
import type {
  BudgetItem,
  BudgetSummary,
  TripRequest,
} from "@/lib/trip-schema";
import {
  askGemini,
  describeTrip,
  routeLines,
  type TripData,
} from "@/lib/agents/shared";

/**
 * Budget agent: estimates what the trip costs for the whole group, as ₹
 * low–high ranges, and how to save. Gemini only estimates the items; code
 * tidies the numbers, adds them up and decides fits / tight / over.
 */

/** What Gemini must return. */
const BudgetReplySchema = z.object({
  items: z
    .array(
      z.object({
        item: z.string().max(80).describe('What the cost is for, e.g. "Trains, both ways"'),
        minInr: z.number().int().describe("Low estimate in ₹ for the whole group"),
        maxInr: z.number().int().describe("High estimate in ₹ for the whole group"),
      }),
    )
    .min(1)
    .max(8)
    .describe("4–6 items"),
  savingTips: z
    .array(z.string().max(200))
    .max(4)
    .describe("2–4 ways to save money on this trip"),
});

export type BudgetEstimate = {
  items: BudgetItem[];
  summary: BudgetSummary;
  savingTips: string[];
};

const SYSTEM = `You are the budget specialist in a team planning a trip in India.
Your job: estimate what the trip costs for the whole group, and how to save.

Rules:
- All costs are rough estimates in Indian rupees (₹) for the whole group, as a low–high range, using typical prices for the month of travel.
- Give 4–6 items, such as travel to and from the start city, local transport, stays, food, and entry tickets or activities. Don't add a total; the app works it out.
- Choose train classes, stays and transport that fit the budget, and count every traveller (children and elders too).
- If the traveller chose flights, list the flights as their own item (economy fares for every traveller, e.g. "Flights: Delhi → Kochi and back"), separate from trains, buses and taxis.
- Never write a travel time.
- If the budget looks too small, make the saving tips say clearly how to get closer to it.
- If you are unsure of a price, give a wider range rather than a precise guess.`;

export async function runBudgetAgent(
  trip: TripRequest,
  data: TripData,
): Promise<BudgetEstimate> {
  const reply = await askGemini({
    schema: BudgetReplySchema,
    system: SYSTEM,
    prompt: `${describeTrip(trip)}

Journeys that are possible (from the app's data; use them to judge transport costs):
${routeLines(data)}

Estimate the budget for ${trip.days} days.`,
  });

  const { items, summary } = summariseBudget(reply.items, trip.budgetInr);
  return { items, summary, savingTips: reply.savingTips };
}

/**
 * Adds up the budget items and decides whether the trip fits the budget.
 * Done in code, not by the model, so the maths is always right.
 */
export function summariseBudget(items: BudgetItem[], budgetInr: number) {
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
