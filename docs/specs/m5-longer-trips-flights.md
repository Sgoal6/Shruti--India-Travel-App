# Spec: Longer trips, more places, and flights

**Milestone:** M5 · **Status:** Done

## 1. Why
<!-- Drafted by the AI from your request: edit it so it says what you mean. -->
As a traveller planning a big trip across India, I want to pick as many places and days as my trip really has, and to fly between far-apart places, so that the planner fits my real trip instead of a short one by bus or train.

## 2. Done when
<!-- Drafted by the AI from your request: edit, add or remove lines. -->
- [x] The form has no limit on places or days: "Number of days" is a plain number field, and I can keep adding places. For example 8 places over 21 days gives a day-by-day plan for every day.
- [x] Under "Getting around" there's a new choice, "Flights for long journeys". When I pick it for a far-apart trip (for example Delhi → Kochi and Goa), the plan shows ✈️ flights for the long journeys and road or train for short hops and places without an airport.
- [x] Every flight shows a time from the app's data or rules ("about 4–5 h door to door, estimated"), never one Gemini made up. The budget lists flights as their own cost.
- [x] Flights are only offered between two places that both have an airport, and not for short hops (under about 300 km).
- [x] If a trip is so long that Gemini can't finish the plan in time, I see a friendly message suggesting fewer days, not an error.

## 3. Not now
- Real flight schedules, airlines, fares or booking links (times and costs stay estimates).
- Flying to the nearest airport and then driving on as one journey (the plan shows them as two journeys instead).
- Splitting very long trips into several plans, or saving trips.

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan

**No number limits.** Days and places have no maximum in the form or on the server; days must still be a whole number of at least 1, and each place can be picked once. Two things keep this safe and affordable without a cap:
- **Cost stays fixed:** every plan is still exactly 5 Gemini calls, however long the trip. A very long trip just makes the composer's reply longer; if it can't finish inside Vercel's time limit, the traveller gets the friendly "try fewer days" message.
- **Prompts stay short with many places:** today every pair of places is listed in the prompts (8 places = 28 pairs, 30 places = 435). Instead, each place lists journeys to its nearest 5 places plus the start city, so the table grows with the number of places, not its square.

- **Files:**
  - `lib/trip-schema.ts`: remove `MAX_DAYS` and `MAX_DESTINATIONS`; add `"flight"` to `TRANSPORT_OPTIONS` and the journey `mode` enums. The plan the browser sends back with chat questions keeps its size checks on text length only, with the day count tied to the trip's own days.
  - `components/trip-form.tsx`: labels become "Places to visit" and "Number of days"; the add-place button never locks; new choice "Flights for long journeys".
  - `data/india-places.json`: add `"airport": true/false` to each of the 187 places (a place has an airport with regular passenger flights). **You should skim this list**: it's reference data I'm adding.
  - `data/travel-estimate-rules.json`: add flight rules: cruising speed (about 650 km/h), detour factor (1.1), fixed door-to-door extra time (about 3 h for getting to the airport, check-in, security and getting out), and minimum flight distance (300 km). Same low/high range factors as today.
  - `lib/trip-data.ts`: `getTravelTime(..., "flight")` returns unavailable unless both places have an airport and are over 300 km apart; otherwise estimates the time from the rules. `getTripContext` includes flights only when the traveller picked flights, and lists each place's nearest 5 places plus the start city instead of every pair.
  - `lib/agents/logistics.ts`: `"flight"` mode; prompt rule "with flights, fly the long journeys, go by road or train for short hops and to places without an airport"; `modePreference` for flights = flight, train, road, bus; flights are never overnight. The reply's `max()` limits on days and places go.
  - `lib/agents/budget.ts`, `composer.ts`, `shared.ts`, `lib/prompts.ts` (chat): describe the flight choice; budget gets "Flights" as its own item; their `max()` limits on places go.
  - `lib/agents/composer.ts` and `app/api/plan/route.ts`: give the composer more time for long trips (40 s, still inside the 60 s route limit), and a friendly "This trip is too long to plan in one go; try fewer days" message when it runs out.
  - `components/trip-plan.tsx`: ✈️ icon for flights.
  - README, `data/README.md`, changelog in `app/page.tsx`. (CLAUDE.md / AGENTS.md / GEMINI.md don't mention limits or travel modes, so they stay as they are.)
- **Data shapes:** `TravelMode = "train" | "bus" | "road" | "flight"`; `Place.airport: boolean` (Zod-checked when the data loads); flight rules added to the rules schema.
- **Model call:** no new Gemini calls; still 5 per plan. Same agents and composer; only their prompts and allowed modes change.

## 5. Tasks
- [x] 1. Data: `airport` field on every place, flight rules, and `getTravelTime` for flights (checked with a small script: e.g. Delhi → Kochi gives a flight time; Munnar has no airport; Bengaluru → Mysuru is too short to fly).
- [x] 2. Schema and form: no limits on days or places, "Flights for long journeys" choice.
- [x] 3. Agents: logistics, budget, composer and chat prompts understand flights; nearest-places route table; no day or place limits; longer composer time and the "try fewer days" message; ✈️ in the plan.
- [x] 4. Docs and changelog.
- [x] 5. Test in the browser: a long trip (21 days, 8 places), a flight trip (Delhi → Kochi, Goa, Munnar), a 30-day / 12-place trip to see how long plans behave, and the "try fewer days" message.

## 6. Check
- [x] Every line in "Done when" is true
- [x] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
