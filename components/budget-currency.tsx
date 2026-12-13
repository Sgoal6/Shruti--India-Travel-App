"use client";

import { useRef, useState } from "react";
import {
  BUDGET_CURRENCIES,
  type BudgetCurrency,
  type RateResponse,
} from "@/lib/currencies";
import type { BudgetItem, BudgetSummary } from "@/lib/trip-schema";

/**
 * The plan's budget table, with a "Show costs also in" menu. Picking a
 * currency asks our own GET /api/rates for today's European Central Bank
 * rate (no AI call), then shows every amount in that currency too, rounded
 * to whole numbers and labelled as an estimate. Rupees stay as they are.
 */
export function BudgetSection({
  items,
  budget,
}: {
  items: BudgetItem[];
  budget: BudgetSummary;
}) {
  const [currency, setCurrency] = useState<BudgetCurrency | "">("");
  const [rates, setRates] = useState<Partial<Record<BudgetCurrency, RateResponse>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The latest pick, so a slow answer for an earlier pick is ignored.
  const latest = useRef<BudgetCurrency | "">("");

  async function pick(next: BudgetCurrency | "") {
    setCurrency(next);
    latest.current = next;
    setError(null);
    if (!next || rates[next]) return; // rupees only, or already fetched
    setLoading(true);
    try {
      const response = await fetch(`/api/rates?to=${next}`);
      const body = await response.json();
      if (latest.current !== next) return;
      if (!response.ok) throw new Error(body.error);
      setRates((known) => ({ ...known, [next]: body as RateResponse }));
    } catch (e) {
      if (latest.current !== next) return;
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Couldn't get exchange rates right now. The budget in rupees is unchanged; try again later.",
      );
    } finally {
      if (latest.current === next) setLoading(false);
    }
  }

  const rate = currency ? rates[currency] : undefined;
  /** "about $130–$195", or nothing while no currency is shown. */
  const converted = (min: number, max = min) => {
    if (!rate) return null;
    const format = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: rate.to,
      maximumFractionDigits: 0,
    });
    const low = format.format(Math.round(min * rate.rate));
    const high = format.format(Math.round(max * rate.rate));
    return (
      <span className="block text-xs font-normal text-sky-200/90">
        about {low === high ? low : `${low}–${high}`}
      </span>
    );
  };

  return (
    <section
      aria-labelledby="plan-budget"
      className="rounded-xl border border-white/15 bg-slate-950/40 p-5 backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="plan-budget" className="text-xl font-semibold">
            Budget{" "}
            <span className="align-middle rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-white/80">
              Estimates
            </span>
          </h2>
          <p className="mt-1 text-xs text-white/60">
            Rough ranges for the whole group. Check real fares and prices
            before you book.
          </p>
        </div>
        <label className="text-xs text-white/70">
          Show costs also in
          <select
            value={currency}
            onChange={(e) => pick(e.target.value as BudgetCurrency | "")}
            className="mt-1 block rounded-lg border border-white/20 bg-slate-900/80 px-2 py-1.5 text-sm text-white focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <option value="">Rupees only</option>
            {BUDGET_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
        </label>
      </div>

      <p aria-live="polite" className="mt-2 text-xs">
        {loading && <span className="text-white/60">Getting the exchange rate…</span>}
        {error && <span className="text-amber-200">{error}</span>}
        {rate && !loading && (
          <span className="text-sky-200/90">
            {rate.label} Rounded to whole numbers.
          </span>
        )}
      </p>

      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="border-b border-white/15 text-left text-white/60">
            <th scope="col" className="py-2 font-medium">
              Item
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Estimate
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.item} className="border-b border-white/10">
              <td className="py-2 pr-3 text-white/85">{item.item}</td>
              <td className="whitespace-nowrap py-2 text-right tabular-nums">
                {rupeeRange(item.minInr, item.maxInr)}
                {converted(item.minInr, item.maxInr)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" className="pt-3 text-left align-top">
              Total
            </th>
            <td className="whitespace-nowrap pt-3 text-right tabular-nums">
              {rupeeRange(budget.totalMinInr, budget.totalMaxInr)}
              {converted(budget.totalMinInr, budget.totalMaxInr)}
            </td>
          </tr>
          <tr className="text-white/70">
            <th scope="row" className="pt-2 text-left align-top font-normal">
              Your budget
            </th>
            <td className="whitespace-nowrap pt-2 text-right tabular-nums">
              {rupees(budget.budgetInr)}
              {converted(budget.budgetInr)}
            </td>
          </tr>
        </tfoot>
      </table>

      <BudgetFit budget={budget} />
    </section>
  );
}

/** One line saying whether the estimate fits the budget. */
function BudgetFit({ budget }: { budget: BudgetSummary }) {
  const range = rupeeRange(budget.totalMinInr, budget.totalMaxInr);
  const yours = rupees(budget.budgetInr);

  const { style, text } = {
    fits: {
      style: "border-emerald-300/30 bg-emerald-950/50 text-emerald-100",
      text: `✅ Fits your budget: ${range} is within ${yours}.`,
    },
    tight: {
      style: "border-amber-300/30 bg-amber-950/50 text-amber-100",
      text: `⚠️ Tight: ${range} may go over your ${yours}. Choose cheaper stays or transport to stay within it.`,
    },
    over: {
      style: "border-rose-300/30 bg-rose-950/50 text-rose-100",
      text: `❌ Over budget: even the low estimate (${rupees(budget.totalMinInr)}) is above your ${yours}.`,
    },
  }[budget.fit];

  return (
    <p className={`mt-4 rounded-lg border p-3 text-sm ${style}`}>{text}</p>
  );
}

function rupees(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function rupeeRange(min: number, max: number) {
  return min === max
    ? rupees(min)
    : `₹${min.toLocaleString("en-IN")}–${max.toLocaleString("en-IN")}`;
}
