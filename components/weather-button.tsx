"use client";

import { useState } from "react";
import type { Month } from "@/lib/months";
import type { Place } from "@/lib/trip-data";

type Row = {
  place: string;
  tempMinC: number;
  tempMaxC: number;
  rain: string;
  rating: "best" | "good" | "avoid";
};

const RATING = {
  best: { label: "Best time to visit", style: "text-emerald-300" },
  good: { label: "Good time to visit", style: "text-sky-300" },
  avoid: { label: "Not a good time", style: "text-rose-300" },
};

const RAIN_ICON = { low: "☀️", medium: "🌦️", high: "🌧️" } as const;

/**
 * "Share weather of the selected location": shows the typical weather for the
 * places and month picked in the form. The numbers come from
 * data/india-seasons.json (passed in by the page), so there's no AI call and
 * no outside weather service. Typical weather, not a live forecast.
 */
export function WeatherButton({
  places,
  selected,
  month,
}: {
  places: Place[];
  selected: string[];
  month: string;
}) {
  const [shown, setShown] = useState<
    { month: string; rows: Row[] } | { error: string } | null
  >(null);

  function share() {
    if (selected.length === 0 || !month) {
      setShown({ error: "Pick at least one place and a month first." });
      return;
    }
    const rows: Row[] = [];
    for (const name of selected) {
      const place = places.find((p) => p.name === name);
      const weather = place?.months.find((m) => m.month === (month as Month));
      if (weather) rows.push({ place: name, ...weather });
    }
    setShown({ month, rows });
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={share}
        className="rounded-full border border-sky-300/40 bg-sky-300/10 px-5 py-2 text-sm font-medium text-sky-100 transition hover:bg-sky-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
      >
        🌤️ Share weather of the selected location
      </button>

      <div aria-live="polite">
        {shown && "error" in shown && (
          <p className="text-sm text-amber-200">{shown.error}</p>
        )}
        {shown && "rows" in shown && (
          <div className="rounded-lg border border-white/15 bg-slate-900/60 p-4">
            <p className="text-xs text-white/60">
              Typical weather in {shown.month}, from the app&apos;s reference
              data. Not a live forecast.
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {shown.rows.map((row) => (
                <li
                  key={row.place}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
                >
                  <span className="font-medium">{row.place}</span>
                  <span className="tabular-nums text-white/85">
                    🌡️ {row.tempMinC}–{row.tempMaxC}°C
                  </span>
                  <span className="text-white/85">
                    {RAIN_ICON[row.rain as keyof typeof RAIN_ICON]} {row.rain}{" "}
                    rain
                  </span>
                  <span className={`text-xs ${RATING[row.rating].style}`}>
                    {RATING[row.rating].label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
