# Reference data

The app reads these files; it never asks the model to guess travel times or seasons. `lib/trip-data.ts` checks all of them with Zod when the app builds, so a mistake here makes `npm run build` fail with a message saying what's wrong.

| File | What it holds |
| --- | --- |
| `india-places.json` | The 187 places users can search for: name, state, latitude and longitude, climate region, whether it has a railway station (`railway`), whether it has its own airport with regular passenger flights (`airport`; places near an airport, like Munnar or Manali, are `false`), whether it's a hill place (`hill`), other names people search for (`aliases`), and an optional short note. |
| `india-climate-regions.json` | 13 climate regions. For each month: a rating (`best` / `good` / `avoid`), a typical temperature range in °C and rain (`low` / `medium` / `high`). A place's weather is its region's. |
| `india-travel-times.json` | Known travel hours between pairs of places, by `train`, `bus` or `road` (hired car), as a min–max range. Each route works in both directions. **These always win over estimates.** |
| `travel-estimate-rules.json` | How a travel time is estimated when the route isn't in `india-travel-times.json`: straight-line distance × a detour factor ÷ an average speed, shown as a range. The last stretch into a hill place uses slower hill speeds, and trains need a station at both ends. Flights (`flight`) need an airport at both ends and at least `minimumKm` between them; their time is distance ÷ flying speed plus `airportHours` for getting to the airport, check-in and getting out. |

All values are approximate and for planning only, not forecasts or timetables. In the app, each journey says whether its time is "from timetable data" or "estimated from distance".

## Common changes

- **Add a place:** add a line to `india-places.json`. Use an existing region `id` from `india-climate-regions.json`, and a name that isn't already used as a name or alias.
- **Fix a travel time:** add the route to `india-travel-times.json` (place names must match `india-places.json` exactly). It replaces the estimate straight away.
- **Tune the estimates:** change the speeds or factors in `travel-estimate-rules.json`.
- **Add or remove an airport:** set `airport` to `true` or `false` for the place in `india-places.json`. Flights to and from it change straight away.

Not covered yet: places only reachable by air or sea (Andaman and Nicobar, Lakshadweep), and real flight schedules or fares.
