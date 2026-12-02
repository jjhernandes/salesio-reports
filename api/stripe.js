import Stripe from "stripe";

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    const error = new Error("STRIPE_SECRET_KEY is not set");
    error.statusCode = 503;
    throw error;
  }
  return new Stripe(key);
}
