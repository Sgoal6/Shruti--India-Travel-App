import "server-only";

import { z } from "zod";

/**
 * Exchange rates from the free Frankfurter API (European Central Bank
 * reference rates, updated once each working day; no key needed). Used by the
 * chat's convertCurrency tool and by GET /api/rates for the budget table.
 * Only an amount and currency codes are sent, never anything about the trip.
 */

const FRANKFURTER_URL = "https://api.frankfurter.dev/v1/latest";
const RATES_TIMEOUT_MS = 5_000;
const RATES_CACHE_SECONDS = 60 * 60; // the rates change once each working day

/** The part of Frankfurter's reply we use; checked before it's trusted. */
const FrankfurterReplySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rates: z.record(z.string(), z.number().nonnegative()),
});

export type RatesResult =
  | { ok: true; date: string; rates: Record<string, number> }
  /** "unsupported": a currency Frankfurter doesn't cover. "unavailable": timeout, network error or an odd reply. */
  | { ok: false; reason: "unsupported" | "unavailable" };

/**
 * `amount` of `base` in each of `symbols`. Never throws: problems come back
 * as `{ ok: false }`, so callers can say so instead of guessing a rate.
 */
export async function fetchRates(
  amount: number,
  base: string,
  symbols: string[],
): Promise<RatesResult> {
  const url = `${FRANKFURTER_URL}?${new URLSearchParams({ amount: String(amount), base, symbols: symbols.join(",") })}`;
  let response: Response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(RATES_TIMEOUT_MS),
      next: { revalidate: RATES_CACHE_SECONDS },
    });
  } catch {
    return { ok: false, reason: "unavailable" }; // timeout or network error
  }
  if (response.status === 404 || response.status === 422) {
    return { ok: false, reason: "unsupported" };
  }
  if (!response.ok) return { ok: false, reason: "unavailable" };

  const reply = FrankfurterReplySchema.safeParse(
    await response.json().catch(() => null),
  );
  if (!reply.success) return { ok: false, reason: "unavailable" };
  return { ok: true, date: reply.data.date, rates: reply.data.rates };
}

/** Whole numbers, except amounts under 1, which keep 2 decimal places so they don't show as 0. */
export function roundAmount(value: number): number {
  return value >= 1 ? Math.round(value) : Math.round(value * 100) / 100;
}

/** How every converted amount is labelled, e.g. "… rate from 11 Dec 2026. …". */
export function estimateLabel(rateDate: string): string {
  const day = new Date(`${rateDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `Estimate: European Central Bank rate from ${day}. Banks, cards and exchange counters charge more.`;
}
