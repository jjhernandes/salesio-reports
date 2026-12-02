// Public Stripe ids for the Cyber Monday funnel. No secrets.
// Psycho Sales LLC, acct_1Pq62HLyMI5kQCK9.

export const COMMUNITY_PRICE = process.env.STRIPE_PRICE_COMMUNITY || "price_1UhftpLyMI5kQCK9YnQHxYFK";
export const PROGRAM_PRICE = process.env.STRIPE_PRICE_PROGRAM || "price_1UhfubLyMI5kQCK9tPFbrk9M";
export const PROGRAM_AMOUNT = 350000;
export const PROGRAM_CURRENCY = "usd";
export const PUBLIC_BASE = (process.env.PUBLIC_BASE_URL || "https://reports.sales.io").replace(/\/$/, "");
export const UPSELL_PAYMENT_LINK = process.env.UPSELL_PAYMENT_LINK || "https://buy.stripe.com/6oU5kE4SKcmT9lp90Xd7q2H";
export const FLOW = "cm-sprint";

export const ALLOWED_ORIGINS = new Set([
  "https://reports.sales.io",
  "https://sales.io",
  "https://www.sales.io",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
]);
