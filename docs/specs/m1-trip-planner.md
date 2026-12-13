# Spec: Day-by-day trip planner with budget

**Milestone:** M1 · **Status:** Done

## 1. Why
As a family planning a trip in India, I want to enter my trip details and get a short day-by-day plan with estimated costs, so that I can see whether the trip fits my days and budget before I book anything.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I open the home page, I see a form asking for start city, places to visit, number of days, travellers (adults, children, elders), month, travel by bus / train / mix, total budget in ₹, food preference (vegetarian or not) and interests.
- [x] When I leave a required field empty, I see which field needs fixing, and no plan is made.
- [x] When I submit a valid form, I see a short day-by-day plan: where I go, how I travel between stops, food ideas that match my food preference, and where I stay each night.
- [ ] Below the plan, I see a budget table with a ₹ range for each item and a total, clearly labelled as estimates, plus one line saying whether it fits my budget.
- [x] When the AI fails or the key is missing, I see a friendly message instead of a crash.
- [x] When I pick places and a month and press "Share weather of the selected location", I see the typical temperature range and rain for each place in that month (in place of the old "Give me a quote" button).

## 3. Not now
- Booking trains, buses or hotels, or showing live fares and availability
- Saving, sharing or printing plans
- Chatting with the planner to change a plan after it's made
- Maps, photos, or live weather forecasts (the weather button shows typical weather for the month, from the data file)

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **How it works:** the form (browser) sends the trip details to a new server route, `POST /api/plan`. The route checks the details, looks up travel times and seasons in `data/*.json`, asks Gemini for a structured plan, adds up the budget, and sends the plan back. The API key stays on the server.
- **Places come from a list.** Start city and places to visit are picked from the places in the data files (no free text), so every trip has real travel times and seasons behind it. First version: about 10 South India places (Hubballi, Bengaluru, Mysuru, Goa, Kochi, Munnar, Alleppey, Thekkady, Thiruvananthapuram, Kovalam).
- **Files:**
  - `data/india-seasons.json` (new): for each place, its region, a short note, and for each month a rating (`best` / `good` / `avoid`), a typical temperature range in °C and rain (`low` / `medium` / `high`).
  - `data/india-travel-times.json` (new): typical hours between pairs of places, by `train`, `bus` or `road`, as a min–max range.
  - `lib/trip-data.ts` (new, server only): reads both files, checks them with Zod, and picks out the rows that matter for one trip.
  - `lib/trip-schema.ts` (new, shared): the Zod schemas below, used by the form and the route.
  - `app/api/plan/route.ts` (new): the route described above.
  - `components/trip-form.tsx` (new, `"use client"`): the form, field errors, a loading state, the result, and the weather button.
  - `components/weather-button.tsx` (new, `"use client"`): "🌤️ Share weather of the selected location". Shows typical weather for the places and month picked in the form. The home page reads the season data on the server and passes it in, so no AI call or outside service is needed.
  - `app/api/quote/route.ts`, `components/quote-button.tsx`: removed.
  - `components/trip-plan.tsx` (new): shows the day-by-day plan and the budget table.
  - `app/page.tsx`: adds the form, removes the quote button, and adds an M1 changelog entry.
  - `README.md`, `data/README.md`, `CLAUDE.md` / `AGENTS.md` / `GEMINI.md`: mention `/api/plan` and the data files, and drop `/api/quote`. `/api/health` stays the way to check the Gemini key.
- **Data shapes (Zod):**
  - `TripRequest`: `startCity` (a place from the list), `destinations` (1–4 places), `days` (1–10), `travellers` { `adults`, `children`, `elders` } (counts, at least one adult or elder), `month` (Jan–Dec), `transport` (`bus` / `train` / `mix`), `budgetInr` (whole rupees, above 0), `food` (`vegetarian` / `non-vegetarian` / `any`), `interests` (optional checkboxes: nature, food, history, beaches, temples, adventure).
  - `TripPlan` (what Gemini must return): `days[]` of { `day`, `title`, `travel` (from, to, mode, hours, or none), `activities[]`, `food[]`, `stay` }, `budget[]` of { `item`, `minInr`, `maxInr` }, and `tips[]`.
  - **Worked out in code, not by the AI:** the budget total (the sum of the item ranges), and the "fits your budget?" line (`fits` if the top of the range is within budget, `tight` if only the bottom is, `over` otherwise).
- **Model call:** `generateText` with `Output.object({ schema: TripPlan })` and `GEMINI_MODEL`. The prompt gives Gemini the trip details plus the matching travel-time and season rows, and tells it to:
  - use only those travel times, and fit each day's travel within the day;
  - say "check locally" instead of guessing a travel time that isn't in the data;
  - give every cost as a ₹ range for the whole group, as a rough estimate;
  - match the food preference;
  - point out if the month is an `avoid` month for any place.
- **Errors:** a bad form returns 400 with field messages; a missing key returns 503; a failed or timed-out AI call returns 502 using `describeGeminiError`. All of them show a friendly message on the page.
- **No new dependencies.**

## 5. Tasks
- [x] 1. Add `data/india-seasons.json` and `data/india-travel-times.json` for the ~10 places. **You review the numbers before we go on**, since the plan relies on them.
- [x] 2. Add `lib/trip-data.ts`, which loads and checks the data files and finds the rows for one trip.
- [x] 3. Add `lib/trip-schema.ts` with the `TripRequest` and `TripPlan` schemas.
- [x] 4. Add `POST /api/plan`, which validates the request, calls Gemini, works out the totals, and handles errors.
- [x] 5. Add `components/trip-plan.tsx` to show the days, the budget table labelled "Estimates", and the fits-your-budget line.
- [x] 6. Add `components/trip-form.tsx` with field errors and a loading state, and put it on the home page.
- [x] 7. Add the weather button to the form, and remove the quote button and `/api/quote`.
- [x] 8. Update the changelog, README, data README and the three rule files; run lint and build; test the Kerala trip from our chat.

## 6. Check
- [x] Every line in "Done when" is true (API, display and field rules tested while building; click-through confirmed by the owner before shipping)
- [x] `docs/critic-checklist.md` passes, except the two "after pushing" items, which wait for the push
- [x] `npm run lint` and `npm run build` pass, and the build also passes with no API key set

**Notes from building it**
- Tested with the Kerala trip (Hubballi → Kochi, Munnar, Alleppey; 5 days; April; 7 travellers; ₹50,000; vegetarian): 5 days, travel times copied from the data, vegetarian food, total ₹45,000–59,000 → "tight".
- The form has no train-class field, so the AI picks one. It tends to price trains like 3AC, which is more than Sleeper. A "train class" field would be a small follow-up spec.
- The "key missing" message uses the same check as `/api/health`, but it wasn't tried live (that needs the dev server restarted without a key).
