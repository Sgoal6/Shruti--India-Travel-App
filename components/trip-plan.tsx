import type { BudgetSummary, PlanResponse } from "@/lib/trip-schema";

/**
 * Shows a finished plan: one card per day, then the budget table and tips.
 * Display only: no state and no data fetching.
 */
export function TripPlan({ result }: { result: PlanResponse }) {
  const { plan, budget, model } = result;

  return (
    <div className="space-y-6 text-left">
      <section aria-labelledby="plan-days">
        <h2 id="plan-days" className="text-xl font-semibold">
          Your day-by-day plan
        </h2>
        <ol className="mt-4 space-y-4">
          {plan.days.map((day) => (
            <li
              key={day.day}
              className="rounded-xl border border-white/15 bg-slate-950/40 p-5 backdrop-blur-sm"
            >
              <p className="flex items-baseline gap-3">
                <span className="rounded-md bg-amber-300/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-200">
                  Day {day.day}
                </span>
                <span className="font-medium">{day.title}</span>
              </p>

              {day.travel.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-sky-200">
                  {day.travel.map((leg, i) => (
                    <li key={i}>
                      {modeIcon(leg.mode)} {leg.from} → {leg.to} by{" "}
                      {leg.mode === "road" ? "car" : leg.mode}
                      {" · "}
                      <span className="font-medium">{leg.hours}</span>{" "}
                      <span className={`text-xs ${SOURCE[leg.source].style}`}>
                        ({SOURCE[leg.source].label})
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-white/85">
                {day.activities.map((activity) => (
                  <li key={activity}>{activity}</li>
                ))}
              </ul>

              <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-3">
                <dt className="text-white/60">🍽️ Food</dt>
                <dd className="text-white/85">{day.food.join(" · ")}</dd>
                <dt className="text-white/60">🛏️ Stay</dt>
                <dd className="text-white/85">{day.stay}</dd>
              </dl>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="plan-budget"
        className="rounded-xl border border-white/15 bg-slate-950/40 p-5 backdrop-blur-sm"
      >
        <h2 id="plan-budget" className="text-xl font-semibold">
          Budget{" "}
          <span className="align-middle rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-white/80">
            Estimates
          </span>
        </h2>
        <p className="mt-1 text-xs text-white/60">
          Rough ranges for the whole group. Check real fares and prices before
          you book.
        </p>

        <table className="mt-4 w-full text-sm">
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
            {plan.budget.map((item) => (
              <tr key={item.item} className="border-b border-white/10">
                <td className="py-2 pr-3 text-white/85">{item.item}</td>
                <td className="whitespace-nowrap py-2 text-right tabular-nums">
                  {rupeeRange(item.minInr, item.maxInr)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="pt-3 text-left">
                Total
              </th>
              <td className="whitespace-nowrap pt-3 text-right tabular-nums">
                {rupeeRange(budget.totalMinInr, budget.totalMaxInr)}
              </td>
            </tr>
          </tfoot>
        </table>

        <BudgetFit budget={budget} />
      </section>

      {plan.tips.length > 0 && (
        <section
          aria-labelledby="plan-tips"
          className="rounded-xl border border-white/15 bg-slate-950/40 p-5 backdrop-blur-sm"
        >
          <h2 id="plan-tips" className="text-xl font-semibold">
            Tips
          </h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-white/85">
            {plan.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-center text-xs text-white/50">
        Planned by {model}. Travel times and seasons come from the app&apos;s
        reference data, never from the AI; costs are AI estimates.
      </p>
    </div>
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

/** How each journey's travel time was worked out. */
const SOURCE = {
  timetable: { label: "from timetable data", style: "text-emerald-300/90" },
  estimate: { label: "estimated from distance", style: "text-sky-300/80" },
  none: { label: "no data for this journey", style: "text-amber-300/90" },
} as const;

function modeIcon(mode: string) {
  return mode === "train" ? "🚆" : mode === "bus" ? "🚌" : "🚗";
}
