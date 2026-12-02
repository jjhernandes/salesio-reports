import { COMMUNITY_PRICE, FLOW, PUBLIC_BASE } from "./config.js";
import { applyCors, send } from "./http.js";
import { getStripe } from "./stripe.js";

// Creates the $97/mo subscription Checkout Session.
// The card is saved on the customer by the subscription so the upsell can charge it off-session.
export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    send(res, 405, { error: "method_not_allowed" });
    return;
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: COMMUNITY_PRICE, quantity: 1 }],
      automatic_tax: { enabled: true },
      billing_address_collection: "auto",
      payment_method_collection: "always",
      success_url: `${PUBLIC_BASE}/cm-sprint/upgrade/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${PUBLIC_BASE}/cm-sprint/`,
      metadata: { flow: FLOW },
      subscription_data: {
        metadata: { flow: FLOW }
      }
    });
    send(res, 200, { url: session.url });
  } catch (error) {
    const status = error.statusCode || 500;
    send(res, status, { error: status === 503 ? "not_configured" : "checkout_failed" });
  }
}
