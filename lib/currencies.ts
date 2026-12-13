/**
 * Currencies the budget table can show, besides rupees. All are covered by
 * the Frankfurter API (European Central Bank rates). Shared by the browser
 * (the menu) and GET /api/rates (to check the request), so no secrets here.
 */
export const BUDGET_CURRENCIES = [
  { code: "USD", name: "US dollars" },
  { code: "EUR", name: "Euros" },
  { code: "GBP", name: "British pounds" },
  { code: "AUD", name: "Australian dollars" },
  { code: "CAD", name: "Canadian dollars" },
  { code: "SGD", name: "Singapore dollars" },
  { code: "CHF", name: "Swiss francs" },
  { code: "JPY", name: "Japanese yen" },
] as const;

export type BudgetCurrency = (typeof BUDGET_CURRENCIES)[number]["code"];

export const BUDGET_CURRENCY_CODES = BUDGET_CURRENCIES.map((c) => c.code) as [
  BudgetCurrency,
  ...BudgetCurrency[],
];

/** What GET /api/rates returns. */
export type RateResponse = {
  base: "INR";
  to: BudgetCurrency;
  /** How much one rupee is worth in `to`. */
  rate: number;
  rateDate: string;
  label: string;
};
