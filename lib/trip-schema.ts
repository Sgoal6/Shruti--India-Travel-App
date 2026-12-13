import { z } from "zod";
import { MONTHS } from "@/lib/months";

/**
 * Shapes for the trip planner, shared by the form (browser) and
 * POST /api/plan (server). No secrets here: browser code imports this file.
 */

export const TRANSPORT_OPTIONS = ["bus", "train", "mix"] as const;
export const FOOD_OPTIONS = ["vegetarian", "non-vegetarian", "any"] as const;
export const INTERESTS = [
  "nature",
  "food",
  "history",
  "beaches",
  "temples",
  "adventure",
] as const;

export const MAX_DAYS = 10;
export const MAX_DESTINATIONS = 4;
const MAX_TRAVELLERS = 20;

const count = (label: string) =>
  z.coerce
    .number({ error: `Enter how many ${label} (0 if none)` })
    .int(`Enter a whole number of ${label}`)
    .min(0, `${label[0].toUpperCase()}${label.slice(1)} can't be below 0`)
    .max(MAX_TRAVELLERS, `Up to ${MAX_TRAVELLERS} ${label}`);

/**
 * What the traveller fills in. Built from the list of known places, so start
 * city and destinations can only be places we have travel data for.
 */
export function tripRequestSchema(placeNames: readonly string[]) {
  const place = (message: string) =>
    z.string({ error: message }).refine((name) => placeNames.includes(name), {
      message,
    });

  return z
    .object({
      startCity: place("Pick a start city"),
      destinations: z
        .array(place("Pick places from the list"), {
          error: "Pick at least one place to visit",
        })
        .min(1, "Pick at least one place to visit")
        .max(MAX_DESTINATIONS, `Pick up to ${MAX_DESTINATIONS} places`)
        .refine((list) => new Set(list).size === list.length, {
          message: "Each place can be picked only once",
        }),
      days: z.coerce
        .number({ error: `Enter the number of days (1–${MAX_DAYS})` })
        .int("Enter a whole number of days")
        .min(1, `Enter the number of days (1–${MAX_DAYS})`)
        .max(MAX_DAYS, `Plans can be up to ${MAX_DAYS} days`),
      travellers: z
        .object(
          {
            adults: count("adults"),
            children: count("children"),
            elders: count("elders"),
          },
          { error: "Enter how many people are travelling" },
        )
        .refine((t) => t.adults + t.elders >= 1, {
          message: "At least one adult or elder must travel",
        })
        .refine((t) => t.adults + t.children + t.elders <= MAX_TRAVELLERS, {
          message: `Up to ${MAX_TRAVELLERS} travellers in total`,
        }),
      month: z.enum(MONTHS, { error: "Pick the month you'll travel" }),
      transport: z.enum(TRANSPORT_OPTIONS, {
        error: "Pick bus, train or a mix",
      }),
      budgetInr: z.coerce
        .number({ error: "Enter your total budget in ₹" })
        .int("Enter the budget in whole rupees")
        .min(1, "Enter your total budget in ₹")
        .max(10_000_000, "That budget is too large for this planner"),
      food: z.enum(FOOD_OPTIONS, { error: "Pick a food preference" }),
      interests: z.array(z.enum(INTERESTS)).default([]),
    })
    .refine((trip) => !trip.destinations.includes(trip.startCity), {
      message: "Your start city is already in the trip; pick other places to visit",
      path: ["destinations"],
    });
}

export type TripRequest = z.infer<ReturnType<typeof tripRequestSchema>>;

/**
 * Turns Zod errors into one message per field, keyed by its path
 * (e.g. "days", "travellers"). The form shows these next to each field.
 */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    // Nested errors (e.g. travellers.adults) show on the parent field.
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}

// ---------------------------------------------------------------------------
// What Gemini must return. The descriptions are part of the instructions the
// model sees, so they say where each value should come from.

const TravelLegSchema = z.object({
  from: z
    .string()
    .describe("Where this journey starts (e.g. the place the group is leaving on the way home). Exact place name from the travel-time table"),
  to: z
    .string()
    .describe("Where this journey ends (e.g. the start city on the way home). Exact place name from the travel-time table"),
  mode: z
    .enum(["train", "bus", "road"])
    .describe("A mode the travel-time table lists as possible for this journey"),
  // No travel time here on purpose: code adds it from data/*.json.
});

const PlanDaySchema = z.object({
  day: z.number().int().describe("Day number, starting at 1"),
  title: z.string().describe("A short title for the day"),
  travel: z
    .array(TravelLegSchema)
    .describe("Journeys made this day; empty if the group stays in one place"),
  activities: z.array(z.string()).describe("2–4 things to do or see"),
  food: z
    .array(z.string())
    .describe("1–3 local dishes or food ideas that match the food preference"),
  stay: z
    .string()
    .describe(
      'Where to stay tonight, e.g. "Munnar: family homestay", or "Overnight train" on travel nights',
    ),
});

const BudgetItemSchema = z.object({
  item: z.string().describe('What the cost is for, e.g. "Trains, both ways"'),
  minInr: z.number().int().describe("Low estimate in ₹ for the whole group"),
  maxInr: z.number().int().describe("High estimate in ₹ for the whole group"),
});

export const TripPlanSchema = z.object({
  days: z.array(PlanDaySchema).min(1),
  budget: z.array(BudgetItemSchema).min(1),
  tips: z.array(z.string()).describe("2–5 short practical tips"),
});

/** The plan exactly as Gemini returns it (journeys without times). */
export type ModelTripPlan = z.infer<typeof TripPlanSchema>;
export type TravelLeg = z.infer<typeof TravelLegSchema>;

/** A journey after code has added its travel time from the data. */
export type TimedTravelLeg = TravelLeg & {
  /** e.g. "4–5 h", or "check locally" when there's no data */
  hours: string;
  /** Where the time came from; "none" when it couldn't be worked out. */
  source: "timetable" | "estimate" | "none";
};

/** The plan as the app shows it: every journey has a time from the data. */
export type TripPlan = Omit<ModelTripPlan, "days"> & {
  days: (Omit<ModelTripPlan["days"][number], "travel"> & {
    travel: TimedTravelLeg[];
  })[];
};
export type BudgetItem = z.infer<typeof BudgetItemSchema>;

/** Worked out in code from the plan's budget items, never by the model. */
export type BudgetSummary = {
  totalMinInr: number;
  totalMaxInr: number;
  budgetInr: number;
  fit: "fits" | "tight" | "over";
};

/** What POST /api/plan sends back when it succeeds. */
export type PlanResponse = {
  plan: TripPlan;
  budget: BudgetSummary;
  model: string;
};
