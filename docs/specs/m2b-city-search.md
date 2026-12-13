# Spec: Search for any city in India

**Milestone:** M2 · **Status:** Done

## 1. Why
As a traveller, I want to type the name of any city or tourist place in India and pick it from suggestions, so that I can plan trips beyond the 10 places the planner knows today.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I type 2 or more letters in "Start city" or "Places to visit", I see matching places with their state (e.g. "Hubballi, Karnataka"), and I can pick one with the mouse or the keyboard (↑ ↓ Enter, Esc to close).
- [x] I can add up to 4 places to visit; each shows as a tag with an × to remove it.
- [x] When I type a place that isn't in the list, I see "We don't have ‹name› yet. Try a nearby city", and the form won't submit it.
- [x] In the plan, every journey shows its travel time, marked either "from timetable data" or "estimated from distance".
- [x] "Share weather of the selected location" works for every place in the list.

## 3. Not now
- Places that aren't in the list (no free text sent to the planner)
- Flights (long trips are by train, bus or road only)
- Maps, or searching the internet for places
- Detecting where the user is
- A "train class" field (separate spec)

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **The idea:** "any city" means picking from a **much bigger list**, about 150 Indian cities and tourist places across every state. The search box suggests names from this list as you type. The project rule still holds: travel times and seasons come from data, never from the AI's memory.
  - **Seasons and weather** come from the place's **climate region**. India is split into about 12 regions, such as "Kerala coast", "Western Ghats hills", "Northern plains", "Thar desert" and "Himalayan hills". Each region has a month-by-month rating, temperature range and rain level.
  - **Travel times:** if a route is in `india-travel-times.json`, that range is used and marked "from timetable data". Otherwise **code** estimates it from the distance between the two places, using written-down speed assumptions, and marks it "estimated from distance".
- **Files:**
  - `data/india-places.json` (new): about 150 places with name, state, latitude and longitude, climate region, whether it has a railway station, whether it's a hill station, and an optional short note. The 10 places we have today are included.
  - `data/india-climate-regions.json` (new): about 12 regions, each with 12 months of rating, °C range and rain. This **replaces** `data/india-seasons.json`, which is removed.
  - `data/travel-estimate-rules.json` (new): the assumptions for estimates, in one place you can review and change. They cover how much longer roads are than a straight line, average speeds by car, bus and train, slower speeds in the hills, and no trains to places without a station.
  - `data/india-travel-times.json`: kept as is. Its routes win over estimates.
  - `lib/trip-data.ts`: loads and checks the new files. It adds `getTravelTime(from, to, mode)`, which returns hours and the source (timetable data or estimate), and finds weather through the place's region.
  - `app/api/plan/route.ts`: **Gemini no longer writes travel hours.** It chooses each journey (from, to, mode), and code fills in the hours and the source label. This way the AI can't invent a travel time even by mistake. The prompt includes the travel-time table for the trip.
  - `lib/trip-schema.ts`: the journey in Gemini's reply loses its `hours` field. The response gains `hours` and `source` for each journey, added by code.
  - `components/place-search.tsx` (new, `"use client"`): an accessible search box with suggestions. Names starting with your text come first, then names containing it, and the state is searched too. It works with the keyboard and with screen readers. It's used once for the start city and once for places to visit (shown as tags).
  - `components/trip-form.tsx`, `components/trip-plan.tsx`, `components/weather-button.tsx`: use the search box, show the "from timetable data" / "estimated from distance" labels, and read weather through regions.
  - `data/README.md`, `README.md`, changelog: updated.
- **Size:** the place list is small (about 15–20 KB), so the page sends it with the form and suggestions appear instantly, without a server call.
- **No new dependencies.**

## 5. Tasks
- [x] 1. Add `india-places.json`, `india-climate-regions.json` and `travel-estimate-rules.json`. **You review a sample** of places, the regions and the speed assumptions before we go on.
- [x] 2. Update `lib/trip-data.ts`: load the new files, add travel times (timetable data first, else estimate) and weather by region, and remove `india-seasons.json`.
- [x] 3. Update `/api/plan` and `lib/trip-schema.ts` so code, not Gemini, fills in every travel time and its source.
- [x] 4. Add `components/place-search.tsx` and use it in the form for the start city and places to visit (tags, up to 4).
- [x] 5. Show the source label for each journey in the plan, and make the weather button use regions.
- [x] 6. Update the docs and changelog, run lint and build, and test the Kerala trip and a north India trip (e.g. Hubballi → Delhi, Agra, Jaipur).

## 6. Check
- [x] Every line in "Done when" is true: checked by driving the page in a headless browser (typing, ↑ ↓ Enter, tags and ×, "We don't have 'Timbuktu' yet", source labels, weather for Kerala and north India places)
- [x] `docs/critic-checklist.md` passes, except the "after pushing" items, which wait for the push
- [x] `npm run lint` and `npm run build` pass, also with no API key set

**Notes from building it**
- 187 places (more than the planned ~150) in 13 climate regions; islands reachable only by air or sea are left out.
- Hill speeds apply only to the last 50 km into a hill place; applying them to the whole trip made Delhi → Shimla 13.5–19 h by car.
- Gemini kept writing the trip home backwards ("Hubballi → Alleppey") even when told not to, so code now fixes the direction on the first and last day.
- Estimates run slow on fast train corridors (Delhi → Agra shows 3.5–5 h; real trains take about 2–3.5 h). Adding popular routes to `india-travel-times.json` fixes this.
- Tested trips: Kerala (Hubballi → Kochi, Munnar, Alleppey; April) and north India (Hubballi → Delhi, Agra, Jaipur; November; typed as "Hubli" and "New Delhi").
