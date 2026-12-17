import { PhotoBackground } from "@/components/photo-background";
import { BACKGROUND_PHOTOS } from "@/lib/backgrounds";
import { TripForm } from "@/components/trip-form";
import { getPlaceOptions, getRegions } from "@/lib/trip-data";

type ChangelogEntry = {
  milestone: string;
  title: string;
  changes: string[];
};

// Newest first. Add an entry here each time you finish a milestone.
const changelog: ChangelogEntry[] = [
  {
    milestone: "M5",
    title: "Longer trips, more places, and flights",
    changes: [
      "No limit on days or places: type any number of days and pick as many places as you like",
      "New \"Flights for long journeys\" choice: flies the long journeys, with road or train for short hops and places without an airport",
      "Flight times come from the app's data (distance plus airport time, \"door to door\"), never from the AI; flights are their own budget item",
      "A friendly \"plan fewer days\" message if a trip is too long to plan in one go, and a clearer one when Gemini is busy",
    ],
  },
  {
    milestone: "M4b",
    title: "See the budget in your own currency",
    changes: [
      "\"Show costs also in\" menu under the budget: US dollars, euros, pounds and 5 more",
      "Every item, the total and your budget shown in that currency, rounded to whole numbers",
      "European Central Bank rates from the free Frankfurter API (GET /api/rates), labelled as estimates with the rate date",
      "No AI call when you switch currency; a short message if the rate service is down",
    ],
  },
  {
    milestone: "M4",
    title: "A team of AI specialists plans each trip",
    changes: [
      "Four agents work on your plan at the same time: season (weather and packing), logistics (route and journeys), budget (costs and ways to save) and culture (food, sights and customs)",
      "A composer puts their advice together into one day-by-day plan, in the same layout as before",
      "If a specialist doesn't answer, you still get a plan, with a tip saying which part is simpler",
      "Travel times and weather still come from the app's data; festivals say \"check dates locally\"",
    ],
  },
  {
    milestone: "M3b",
    title: "Convert prices into other currencies",
    changes: [
      "Ask the chat for an amount in another currency, e.g. \"our budget in US dollars\"",
      "Live European Central Bank rates from the free Frankfurter API, rounded to whole numbers, with the rate date",
      "Labelled as estimates; says so instead of guessing when a currency isn't covered or the service is down",
    ],
  },
  {
    milestone: "M3",
    title: "Ask follow-up questions about your trip",
    changes: [
      "A chat box under each plan, with suggested questions; answers appear word by word (POST /api/chat)",
      "Answers know your trip and plan, and remember earlier questions in the same chat",
      "Journey times and weather in answers come from the app's data, with their source, or say \"check locally\"",
      "Stop an answer midway; a friendly message and \"Try again\" if something goes wrong",
      "Planning a new trip starts a fresh chat",
    ],
  },
  {
    milestone: "M2",
    title: "Photos of India and search for any city",
    changes: [
      "Search boxes with suggestions for 187 cities and tourist places across India, including other names (Cochin, Bangalore)",
      "Places to visit show as tags you can remove",
      "Gemini no longer writes travel times: code adds each one from timetable data or estimates it from distance, and labels which",
      "Weather and seasons come from 13 climate regions",
      "Background photos: houseboats and coconut palms, the Taj Mahal, fishing boats on a Kerala beach, and the Red Fort",
      "Photos fade slowly from one to the next; one still photo when \"reduce motion\" is on",
      "Freely licensed photos from Wikimedia Commons, credited at the bottom of the page",
    ],
  },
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
      {/* Photos of India behind everything; the night-sky colours show if they don't load. */}
      <PhotoBackground />

      <div className="relative w-full max-w-2xl text-center [text-shadow:0_1px_10px_rgb(2_6_23/0.7)]">
        <p className="text-sm font-medium uppercase tracking-widest text-amber-300">
          AI Developers Workshop
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          India Trip Planner
        </h1>
        <p className="mt-4 text-lg text-white/75">
          A multi-agent assistant that plans realistic trips across India.
        </p>
        <TripForm options={getPlaceOptions()} regions={getRegions()} />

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

        <footer className="mt-16 text-left text-xs text-white/60">
          <h2 className="font-medium uppercase tracking-widest">
            Photo credits
          </h2>
          <ul className="mt-2 space-y-1">
            {BACKGROUND_PHOTOS.map((photo) => (
              <li key={photo.src}>
                <a
                  href={photo.sourceUrl}
                  className="underline decoration-white/30 underline-offset-2 hover:text-white"
                >
                  {photo.alt}
                </a>
                {" by "}
                {photo.author}, licensed under{" "}
                <a
                  href={photo.licenceUrl}
                  className="underline decoration-white/30 underline-offset-2 hover:text-white"
                >
                  {photo.licence}
                </a>
                , via Wikimedia Commons.
              </li>
            ))}
          </ul>
        </footer>
      </div>
    </main>
  );
}
