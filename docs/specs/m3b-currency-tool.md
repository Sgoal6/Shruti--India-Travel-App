# Spec: Currency conversion in the trip chat

**Milestone:** M3b · **Status:** Approved

## 1. Why
<!-- Drafted by the AI from your request: edit it so it says what you mean. -->
As a traveller from abroad (or someone budgeting in another currency), I want to ask the trip chat what my budget or a cost is in my own currency, so that I understand the prices without leaving the app.

## 2. Done when
<!-- Drafted by the AI from your request: edit, add or remove lines. -->
- [x] When I ask the chat "What is ₹50,000 in US dollars?", the answer gives a rounded amount, the date of the exchange rate, and says it's an estimate.
- [x] When I ask about several currencies at once (for example dollars and euros), I get each one.
- [x] When I ask for a currency the app can't convert (for example Sri Lankan rupees), the answer says so and doesn't guess a rate.
- [x] When the exchange-rate service is down or slow, the chat still answers, and says it couldn't get a rate right now.

## 3. Not now
- Converting the plan's budget table or showing prices in another currency on the page (the chat only).
- A currency picker in the form.
- Past rates ("what was it last year?") or rate trends.
- Currencies the Frankfurter API doesn't have (it covers about 30, from the European Central Bank; not AED, LKR, NPR, BDT).

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Decisions:** whole numbers; Frankfurter for now (another API can replace it later if the missing currencies are needed).
- **Files:**
  - `lib/chat-tools.ts`: add a `convertCurrency` tool next to `travelTime` and `placeWeather`. It runs on the server only.
  - `lib/prompts.ts`: add a rule: currency amounts come only from `convertCurrency`; always give the rate date and say it's an estimate; if the tool fails, say so and don't guess.
  - `components/trip-chat.tsx`: show "Checking exchange rates…" while the look-up runs.
  - `README.md` and the changelog in `app/page.tsx`: say where rates come from.
- **What the tool takes** (checked with Zod; Gemini fills it in):
  - `amount`: a number above 0, up to 10,00,00,000.
  - `base`: a 3-letter currency code, for example `INR`.
  - `symbols`: 1–5 currency codes to convert to, for example `["USD", "EUR"]`, not including `base`.
- **The call:** `GET https://api.frankfurter.dev/v1/latest?amount=…&base=…&symbols=…`. No key is needed, so no new secret. Only the amount and currency codes are sent, never anything about the traveller or the trip.
  - It gives up after 5 seconds.
  - The reply is checked with Zod (`{ amount, base, date, rates }`) before use.
  - Rates are cached for 1 hour, because they only change once each working day.
  - No new dependency: it uses the built-in `fetch`.
- **What the tool returns:**
  - On success: `{ found: true, amount, base, converted: [{ currency, amount }], rateDate, label }`. Each converted amount is rounded to a whole number (amounts under 1 keep 2 decimal places, so ₹10 shows as 0.12 USD rather than 0). The label reads: "Estimate: European Central Bank rate from <date>. Banks, cards and exchange counters charge more."
  - Unknown currency (the API returns 404) or same currency twice (422): `{ found: false, message }` saying which currencies it can't convert.
  - Timeout, network error or a reply in an unexpected shape: `{ found: false, message: "Couldn't get exchange rates right now; try again later." }`. The chat never crashes because of this tool.

## 5. Tasks
- [x] 1. Add `convertCurrency` to `lib/chat-tools.ts`. Test it from the command line: ₹50,000 → USD and EUR; 100 USD → INR; an unknown currency; INR → INR; and a simulated timeout.
- [x] 2. Add the currency rule to `lib/prompts.ts` and the "Checking exchange rates…" label to the chat.
- [x] 3. Update the README and changelog. Run lint and build (also with no key). Test in the browser: ₹50,000 in dollars; dollars and euros together; Sri Lankan rupees; the service failing.

## 6. Check
- [x] Every line in "Done when" is true
- [x] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
