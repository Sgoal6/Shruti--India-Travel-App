# Spec: Planner agents (season, logistics, budget, culture)

**Milestone:** M4 · **Status:** Approved

## 1. Why
<!-- Drafted by the AI from your request: edit it so it says what you mean. -->
As a traveller, I want my plan to be worked out by four specialists (season, logistics, budget and culture) whose advice is then put together into one itinerary, so that each part of the plan gets proper attention and the plan is more useful than one general answer.

## 2. Done when
<!-- Drafted by the AI from your request: edit, add or remove lines. -->
- [x] When I press "Plan my trip", I get a day-by-day plan in the same layout as now, and the chat below it still works.
- [x] The plan shows advice from each specialist: weather and packing for the month (season), a sensible route and which days are for travel (logistics), a budget with ways to save (budget), and food and things to see that match my food preference and interests (culture).
- [x] Travel times are still from the app's data with their source, or say "check locally". Weather still comes from the data.
- [x] The plan arrives within a minute.
- [x] If one specialist fails (or more), I still get a plan, with a tip saying which part is simpler this time. Only if the final step fails do I see a friendly message and can try again.

## 3. Not now
- Showing each specialist's advice separately on the page, or a progress bar per specialist.
- Letting the trip chat call the specialists.
- Changes to the form or the plan's layout.

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Decisions:** approved as drafted, plus: a plan still comes back when an agent fails.
- **Spec location:** the request mentioned `docs/spec.md`, which doesn't exist; this spec is that file, kept with the others in `docs/specs/`.
- **How it fits together:**

  ```
  POST /api/plan ─ check the form (Zod) ─ look up data/*.json
     ├─ season agent    ┐
     ├─ logistics agent │  in parallel (Promise.all), 4 Gemini calls
     ├─ budget agent    │
     └─ culture agent   ┘
           └─ composer: 1 more Gemini call → Itinerary
  code then adds travel times from the data and the budget total, as now
  ```

- **Files** (all in `lib/agents/`, server-only):
  - `shared.ts`: the trip summary every agent gets, plus the data rows (weather and travel-time table) from `getTripContext`. Agents only get data, never the key.
  - `season.ts`: `runSeasonAgent(trip, data) → SeasonAdvice`.
  - `logistics.ts`: `runLogisticsAgent(trip, data) → LogisticsPlan`.
  - `budget.ts`: `runBudgetAgent(trip, data) → BudgetEstimate`.
  - `culture.ts`: `runCultureAgent(trip, data) → CultureNotes`.
  - `composer.ts`: `composeItinerary(trip, season, logistics, budget, culture) → Itinerary`.
  - `app/api/plan/route.ts`: runs the four with `Promise.all`, each wrapped so a failure gives "no answer" instead of failing the rest; then the composer; then `addTravelTimes` and `summariseBudget` as now. The old one-shot prompt goes.
- **Typed outputs** (each a Zod schema with size limits; Gemini's reply is checked with `Output.object`):
  - `SeasonAdvice`: for each place, how the month feels (only from the data's temperature and rain), best time of day to go out, what to pack, cautions; plus a better month if the data says to avoid this one.
  - `LogisticsPlan`: the order to visit places, and for each day where the group sleeps and the journeys (from, to, mode, overnight or not). No times: the same rule as now. Code checks every place and mode against the data.
  - `BudgetEstimate`: 4–6 budget items as ₹ low–high ranges for the whole group, and 2–4 ways to save. Totals and fits / tight / over stay in code.
  - `CultureNotes`: for each place, dishes that match the food preference, things to see that match the interests, plus a few etiquette tips. No festival dates (it says "check locally" instead of guessing).
  - `Itinerary`: the same shape the page shows today (days with title, travel, activities, food, stay; budget; tips), so the plan display and the chat don't change. The day-by-day **journeys come from the logistics agent** and the **budget items from the budget agent**, copied in by code, so the composer can't change them; the composer writes titles, activities, food, stays and tips from all four.
- **Model:** every agent uses `GEMINI_MODEL` from `lib/model.ts`.
- **When an agent fails** (error, odd reply or more than 20 s), the composer fills that part in itself, as the planner does today, and code adds a tip saying which part is simpler this time:
  - no season advice: the composer uses the weather rows from the data;
  - no logistics: the composer chooses the journeys (from, to, mode) from the travel-time table; code still adds the times;
  - no budget: the composer writes the budget items;
  - no culture: the composer picks food and sights itself, still matching the food preference.

  So the composer's reply always has the full plan shape; code then swaps in the logistics journeys and budget items when those agents answered.
- **Time:** the four agents run at the same time (each up to 20 s), then the composer (up to 30 s), inside Vercel's 60 s limit. Only if the composer fails does the plan fail, with a friendly message that says to try again.
- **Cost:** each plan becomes **5 Gemini calls instead of 1**, so the free quota runs out 5 times faster.

## 5. Tasks
- [x] 1. Add `lib/agents/shared.ts` and the **season** agent; try it from the command line; `npm run build`.
- [x] 2. Add the **logistics** agent; try it; `npm run build`.
- [x] 3. Add the **budget** agent; try it; `npm run build`.
- [x] 4. Add the **culture** agent; try it; `npm run build`.
- [x] 5. Add the **composer**; try it with the four outputs; `npm run build`.
- [x] 6. Use them in `POST /api/plan` with `Promise.all`; friendly errors; `npm run build`.
- [x] 7. Update the README, rule files and changelog; lint and build (also with no key); test in the browser: the Kerala trip, the Mumbai → Goa trip, a month to avoid, a vegetarian group; check timings.

## 6. Check
- [x] Every line in "Done when" is true
- [x] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
