# Spec: Budget in other currencies

**Milestone:** M4b · **Status:** Approved

## 1. Why
<!-- Drafted by the AI from your request: edit it so it says what you mean. -->
As an international traveller, I want to see the plan's budget in my own currency as well as in rupees, so that I understand what the trip costs without converting each number myself.

## 2. Done when
<!-- Drafted by the AI from your request: edit, add or remove lines. -->
- [x] Under the plan's budget table there's a "Show costs also in" menu. It starts on "Rupees only".
- [x] When I pick a currency (for example US dollars), every budget item, the total and my budget limit also show in that currency, rounded to whole numbers, e.g. "₹12,000–₹18,000 · about $130–$195".
- [x] Next to the converted numbers I see the rate date and that they're an estimate: "Estimate: European Central Bank rate from 11 Dec 2026. Banks, cards and exchange counters charge more."
- [x] Switching currency doesn't plan the trip again (no Gemini call), and is quick.
- [x] If the exchange-rate service is down, I see a short friendly message and the rupee budget stays as it is.

## 3. Not now
- Picking the currency in the trip form, or remembering it between visits.
- Converting prices written inside the day-by-day plan or the tips.
- Currencies Frankfurter doesn't cover (UAE dirham, Sri Lankan rupee, Nepalese rupee, Bangladeshi taka).
- Changes to the chat's convertCurrency tool (it keeps working as it does).

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Where the numbers come from:** the same Frankfurter call as the chat's convertCurrency tool, for example `GET https://api.frankfurter.dev/v1/latest?amount=1&base=INR&symbols=USD` → `{ "date": "2026-12-11", "rates": { "USD": 0.01082 } }`. These are European Central Bank reference rates, updated once each working day, not live, so they're always shown as estimates with the rate date.
- **Code does the converting, not Gemini:** each amount is rupees × rate, rounded to a whole number. This needs no AI call. The budget agent's job doesn't change.
- **Files:**
  - `lib/currency.ts` (new, server-only): the Frankfurter call (5 s timeout, Zod check of the reply, 1-hour cache), moved out of `lib/chat-tools.ts` so the chat tool and the new route share one copy. The chat tool works exactly as before.
  - `lib/currencies.ts` (new, shared with the browser, no secrets): the menu's currencies: US dollar, euro, British pound, Australian dollar, Canadian dollar, Singapore dollar, Swiss franc, Japanese yen. All are covered by Frankfurter.
  - `app/api/rates/route.ts` (new): `GET /api/rates?to=USD` → `{ base: "INR", to, rate, rateDate }`. `to` is checked with Zod against the menu list. Friendly error messages (400 for an unknown currency, 502 if the service fails).
  - `components/budget-currency.tsx` (new, `"use client"`): the menu. It fetches the rate when you pick a currency, keeps it while the page is open, and shows the converted numbers and the estimate note.
  - `components/trip-plan.tsx`: the budget table gets the converted amounts next to the rupees when a currency is picked. The rest of the plan is unchanged.
- **Why a menu under the budget rather than a form field:** you can switch currencies any time without re-planning, and with no extra Gemini calls (each plan is already 5).

## 5. Tasks
- [x] 1. Move the Frankfurter call into `lib/currency.ts` (the chat tool uses it; re-run the M3b tool tests), add `lib/currencies.ts` and `GET /api/rates`. Test it from the command line: USD, EUR, JPY, an unknown currency, the service failing. `npm run build`.
- [x] 2. Add the currency menu and the converted amounts to the budget table. `npm run build`.
- [x] 3. Update the README, rule files (`GET /api/rates` under Commands) and changelog. Lint and build (also with no key). Test in the browser: US dollars, euros, yen, back to "Rupees only", the service failing, and on a phone-sized screen.

## 6. Check
- [x] Every line in "Done when" is true
- [x] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
