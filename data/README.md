# Reference data

Used from M1 onward. The app reads these files; it never asks the model to guess them.

| File | What it holds |
| --- | --- |
| `india-travel-times.json` | Typical travel hours between places, by `train`, `bus` or `road` (hired car), as a min–max range. Each route works in both directions. |
| `india-seasons.json` | For each place: region, a short note, and for each month a rating (`best` / `good` / `avoid`), a typical temperature range in °C and rain (`low` / `medium` / `high`). |

**Places covered so far (10):** Hubballi, Bengaluru, Mysuru, Goa, Kochi, Munnar, Alleppey, Thekkady, Thiruvananthapuram, Kovalam.

All values are approximate and for planning only, not forecasts or timetables. To add a place, add it to `india-seasons.json` and add routes from it to its neighbours in `india-travel-times.json`. Place names must match exactly in both files.
