import { z } from "zod";
import { BUDGET_CURRENCY_CODES, type RateResponse } from "@/lib/currencies";
import { estimateLabel, fetchRates } from "@/lib/currency";

/**
 * Frankfurter rounds each rate to a few digits (₹1 = 0.01082 USD), so ask
 * what ₹1,00,000 is worth and divide: that keeps about five more digits.
 */
const PRECISION_AMOUNT = 100_000;

const QuerySchema = z.object({
  to: z.enum(BUDGET_CURRENCY_CODES, { error: "Pick a currency from the list." }),
});

/**
 * GET /api/rates?to=USD
 *
 * How much one rupee is worth in another currency, from the Frankfurter API
 * (European Central Bank rates, cached for an hour). The budget table uses it
 * to show costs in the traveller's currency; the browser does the
 * multiplying. No Gemini call and no key involved.
 */
export async function GET(request: Request) {
  const query = QuerySchema.safeParse({
    to: new URL(request.url).searchParams.get("to")?.toUpperCase(),
  });
  if (!query.success) {
    return Response.json(
      { error: query.error.issues[0]?.message ?? "Pick a currency from the list." },
      { status: 400 },
    );
  }
  const { to } = query.data;

  const result = await fetchRates(PRECISION_AMOUNT, "INR", [to]);
  if (!result.ok || !(to in result.rates)) {
    return Response.json(
      { error: "Couldn't get exchange rates right now. The budget in rupees is unchanged; try again later." },
      { status: 502 },
    );
  }

  const response: RateResponse = {
    base: "INR",
    to,
    rate: result.rates[to] / PRECISION_AMOUNT,
    rateDate: result.date,
    label: estimateLabel(result.date),
  };
  return Response.json(response);
}
