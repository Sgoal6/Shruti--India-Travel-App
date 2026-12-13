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

export type BudgetItem = z.infer<typeof BudgetItemSchema>;

// ---------------------------------------------------------------------------
// The plan as the app shows it: every journey has a time from the data.
// Also used to check the plan the browser sends back with chat questions, so
// it has size limits (it comes from the browser, which can't be trusted).

const text = (max: number) => z.string().max(max);
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max);

const TimedTravelLegSchema = z.object({
  from: text(80),
  to: text(80),
  mode: z.enum(["train", "bus", "road"]),
  /** e.g. "4–5 h", or "check locally" when there's no data */
  hours: text(40),
  /** Where the time came from; "none" when it couldn't be worked out. */
  source: z.enum(["timetable", "estimate", "none"]),
});

export const TimedTripPlanSchema = z.object({
  days: list(
    z.object({
      day: z.number().int().min(1).max(MAX_DAYS + 2),
      title: text(200),
      travel: list(TimedTravelLegSchema, 6),
      activities: list(text(300), 10),
      food: list(text(200), 10),
      stay: text(200),
    }),
    MAX_DAYS + 2,
  ).min(1),
  budget: list(
    z.object({
      item: text(200),
      minInr: z.number().int().min(0),
      maxInr: z.number().int().min(0),
    }),
    12,
  ).min(1),
  tips: list(text(400), 10),
});

export type TimedTravelLeg = z.infer<typeof TimedTravelLegSchema>;
export type TripPlan = z.infer<typeof TimedTripPlanSchema>;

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

// ---------------------------------------------------------------------------
// Chat about the trip (POST /api/chat)

/** Most messages in one chat (questions and answers together). */
export const MAX_CHAT_MESSAGES = 20;
/** Longest question a traveller can send, in characters. */
export const MAX_QUESTION_CHARS = 1000;

export const CHAT_FULL_MESSAGE =
  "This chat is full. Plan the trip again to start a new one.";
export const QUESTION_TOO_LONG_MESSAGE = `Please keep your question under ${MAX_QUESTION_CHARS.toLocaleString("en-IN")} characters.`;

/**
 * What the chat sends with every question: the conversation so far, plus the
 * trip details and the plan the traveller is looking at. The messages' own
 * shape is checked by the AI SDK (validateUIMessages) in the route.
 */
export function chatRequestSchema(placeNames: readonly string[]) {
  return z.object({
    messages: z
      .array(z.unknown())
      .min(1, "Ask a question to start the chat.")
      .max(MAX_CHAT_MESSAGES, CHAT_FULL_MESSAGE),
    trip: tripRequestSchema(placeNames),
    plan: TimedTripPlanSchema,
  });
}
