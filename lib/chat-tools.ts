import "server-only";

import { tool } from "ai";
import { z } from "zod";
import { MONTHS } from "@/lib/months";
import {
  getMonthWeather,
  getTravelTime,
  resolvePlaceName,
} from "@/lib/trip-data";

/**
 * Read-only look-ups the trip chat can use, so Gemini answers questions about
 * travel times and weather from data/*.json instead of from memory. Neither
 * tool changes anything. Server-only: used by app/api/chat/route.ts.
 */

const SOURCE_LABEL = {
  timetable: "from timetable data",
  estimate: "estimated from distance",
} as const;

const notInData = (place: string) =>
  `"${place}" isn't in the app's place list, so there's no data for it. Say "check locally".`;

export const chatTools = {
  travelTime: tool({
    description:
      "Look up how long a journey takes between two places in India, from the app's data. Use this for any travel time that isn't already in the plan. Never state a travel time without it.",
    inputSchema: z.object({
      from: z.string().min(1).max(80).describe("Where the journey starts, e.g. \"Munnar\""),
      to: z.string().min(1).max(80).describe("Where the journey ends, e.g. \"Thekkady\""),
      mode: z
        .enum(["train", "bus", "road"])
        .describe('"road" means a hired car or taxi'),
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
};
