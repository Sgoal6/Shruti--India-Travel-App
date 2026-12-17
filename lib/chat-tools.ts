import "server-only";

import { tool } from "ai";
import { z } from "zod";
import { estimateLabel, fetchRates, roundAmount } from "@/lib/currency";
import { MONTHS } from "@/lib/months";
import { TRAVEL_MODES } from "@/lib/trip-schema";
import {
  getMonthWeather,
  getTravelTime,
  resolvePlaceName,
} from "@/lib/trip-data";

/**
 * Read-only look-ups the trip chat can use, so Gemini answers questions about
 * travel times and weather from data/*.json, and currency conversions from the
 * Frankfurter API, instead of from memory. No tool changes anything.
 * Server-only: used by app/api/chat/route.ts.
 */

const SOURCE_LABEL = {
  timetable: "from timetable data",
  estimate: "estimated from distance",
} as const;

const notInData = (place: string) =>
  `"${place}" isn't in the app's place list, so there's no data for it. Say "check locally".`;

const MAX_AMOUNT = 100_000_000; // ₹10 crore

const currencyCode = z
  .string()
  .regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code")
  .describe('3-letter currency code, e.g. "INR", "USD", "EUR"');

const RATES_UNAVAILABLE =
  "Couldn't get exchange rates right now; try again later. Say so, and don't guess a rate.";

function cantConvert(from: string, to: string[]): string {
  return `The exchange-rate service can't convert ${from} to ${to.join(", ")}: it covers only about 30 currencies, from the European Central Bank, and at least one of these isn't among them. Say so, and don't guess a rate.`;
}

export const chatTools = {
  travelTime: tool({
    description:
      "Look up how long a journey takes between two places in India, from the app's data. Use this for any travel time that isn't already in the plan. Never state a travel time without it.",
    inputSchema: z.object({
      from: z.string().min(1).max(80).describe("Where the journey starts, e.g. \"Munnar\""),
      to: z.string().min(1).max(80).describe("Where the journey ends, e.g. \"Thekkady\""),
      mode: z
        .enum(TRAVEL_MODES)
        .describe('"road" means a hired car or taxi; "flight" needs an airport at both places'),
    }),
    execute: async ({ from, to, mode }) => {
      const a = resolvePlaceName(from);
      const b = resolvePlaceName(to);
      if (!a) return { found: false, message: notInData(from) };
      if (!b) return { found: false, message: notInData(to) };
      if (a === b) return { found: false, message: "Both places are the same." };

      const time = getTravelTime(a, b, mode);
      if (!time.available) {
        return {
          found: false,
          message: `No ${mode} journey from ${a} to ${b}: ${time.reason}. Suggest another mode, or say "check locally".`,
        };
      }
      return {
        found: true,
        from: a,
        to: b,
        mode,
        hours:
          time.hoursMin === time.hoursMax
            ? `${time.hoursMin} h`
            : `${time.hoursMin}–${time.hoursMax} h`,
        source: SOURCE_LABEL[time.source],
      };
    },
  }),

  placeWeather: tool({
    description:
      "Look up the typical weather and whether it's a good time to visit a place in India in a given month, from the app's data. Use this for any season or weather question about a place or month that isn't already covered.",
    inputSchema: z.object({
      place: z.string().min(1).max(80).describe('e.g. "Ooty"'),
      month: z.enum(MONTHS).describe('Three-letter month, e.g. "Apr"'),
    }),
    execute: async ({ place, month }) => {
      const name = resolvePlaceName(place);
      if (!name) return { found: false, message: notInData(place) };
      const weather = getMonthWeather(name, month);
      if (!weather) return { found: false, message: notInData(place) };
      return {
        found: true,
        place: weather.place,
        state: weather.state,
        month,
        temperature: `${weather.tempMinC}–${weather.tempMaxC}°C`,
        rain: weather.rain,
        rating: weather.rating,
        climateRegion: weather.region,
        note: weather.note,
        about: "Typical weather from the app's data, not a forecast.",
      };
    },
  }),

  convertCurrency: tool({
    description:
      "Convert an amount of money from one currency to others, using the latest European Central Bank rates. Use this for every currency conversion; never convert from memory. Only the amount and currency codes are sent.",
    inputSchema: z.object({
      amount: z.number().positive().max(MAX_AMOUNT).describe("The amount to convert, e.g. 50000"),
      base: currencyCode.describe('The currency the amount is in, e.g. "INR"'),
      symbols: z
        .array(currencyCode)
        .min(1)
        .max(5)
        .describe('Currencies to convert to, e.g. ["USD", "EUR"]'),
    }),
    execute: async ({ amount, base, symbols }) => {
      const from = base.toUpperCase();
      const to = [...new Set(symbols.map((code) => code.toUpperCase()))].filter(
        (code) => code !== from,
      );
      if (to.length === 0) {
        return { found: false, message: `The amount is already in ${from}; there's nothing to convert.` };
      }

      const result = await fetchRates(amount, from, to);
      if (!result.ok) {
        return {
          found: false,
          message: result.reason === "unsupported" ? cantConvert(from, to) : RATES_UNAVAILABLE,
        };
      }

      const converted = to
        .filter((code) => code in result.rates)
        .map((code) => ({ currency: code, amount: roundAmount(result.rates[code]) }));
      const missing = to.filter((code) => !(code in result.rates));
      if (converted.length === 0) return { found: false, message: cantConvert(from, missing) };

      return {
        found: true,
        amount,
        base: from,
        converted,
        ...(missing.length > 0 && { notConverted: cantConvert(from, missing) }),
        rateDate: result.date,
        label: estimateLabel(result.date),
      };
    },
  }),
};
