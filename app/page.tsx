import { Rangoli } from "@/components/rangoli";
import { TripForm } from "@/components/trip-form";
import { getPlaces } from "@/lib/trip-data";

type ChangelogEntry = {
  milestone: string;
  title: string;
  changes: string[];
};

// Newest first. Add an entry here each time you finish a milestone.
const changelog: ChangelogEntry[] = [
  {
    milestone: "M1",
    title: "Day-by-day trip planner",
    changes: [
      "Trip form: start city, places, days, travellers, month, transport, budget, food and interests",
      "Gemini writes a day-by-day plan in a fixed, checked shape (POST /api/plan)",
      "Travel times and seasons come from data/*.json for 10 South India places, never from the AI's memory",
      "Budget table with estimated ranges; the total and fits / tight / over are worked out in code",
      "\"Share weather of the selected location\" shows typical weather for the month, from the data",
      "Removed the \"Give me a quote\" button; /api/health checks the Gemini key",
    ],
  },
  {
    milestone: "M0",
    title: "Placeholder app live",
    changes: [
      "Next.js, TypeScript and Tailwind starter, deployed on Vercel",
      "Gemini API key kept on the server, checked by /api/health",
      "Model ID set in one place: lib/model.ts",
      "Shared project rules for AI coding assistants",
      "Night-sky landing page with rangoli-inspired art",
      "\"Give me a quote\" button to check the Gemini connection",
    ],
  },
];

export default function Home() {
  return (
    <main className="bg-palace-night relative flex flex-1 items-center justify-center overflow-hidden px-6 py-24 text-white">
      {/* Decorative rangoli art, behind everything */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Rangoli className="absolute bottom-0 left-1/2 w-[150vmin] max-w-none -translate-x-1/2 translate-y-1/2 opacity-20 sm:w-[100vmin]" />
        <Rangoli className="absolute -left-20 -top-20 w-52 opacity-15 sm:-left-28 sm:-top-28 sm:w-80" />
        <Rangoli className="absolute -right-20 -top-20 w-52 opacity-15 sm:-right-28 sm:-top-28 sm:w-80" />
      </div>

      <div className="relative w-full max-w-2xl text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-amber-300">
          AI Developers Workshop
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          India Trip Planner
        </h1>
        <p className="mt-4 text-lg text-white/75">
          A multi-agent assistant that plans realistic trips across India.
        </p>
        <TripForm places={getPlaces()} />

        <section aria-labelledby="changelog" className="mt-16 text-left">
          <h2
            id="changelog"
            className="text-sm font-medium uppercase tracking-widest text-white/60"
          >
            Changelog
          </h2>
          <ol className="mt-4 space-y-4">
            {changelog.map((entry) => (
              <li
                key={entry.milestone}
                className="rounded-xl border border-white/15 bg-slate-950/40 p-5 backdrop-blur-sm"
              >
                <p className="flex items-baseline gap-3">
                  <span className="rounded-md bg-amber-300/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-200">
                    {entry.milestone}
                  </span>
                  <span className="font-medium">{entry.title}</span>
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-white/80">
                  {entry.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
