import { BudgetSection } from "@/components/budget-currency";
import type { PlanResponse } from "@/lib/trip-schema";

/**
 * Shows a finished plan: one card per day, then the budget table (with its
 * currency menu, see budget-currency.tsx) and tips. No state of its own.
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
                      <span className="font-medium">
                        {leg.hours}
                        {leg.mode === "flight" && " door to door"}
                      </span>{" "}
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

      <BudgetSection items={plan.budget} budget={budget} />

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

/** How each journey's travel time was worked out. */
const SOURCE = {
  timetable: { label: "from timetable data", style: "text-emerald-300/90" },
  estimate: { label: "estimated from distance", style: "text-sky-300/80" },
  none: { label: "no data for this journey", style: "text-amber-300/90" },
} as const;

function modeIcon(mode: string) {
  return mode === "train" ? "🚆" : mode === "bus" ? "🚌" : mode === "flight" ? "✈️" : "🚗";
}
