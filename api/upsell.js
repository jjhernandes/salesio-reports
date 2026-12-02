import { COMMUNITY_PRICE, FLOW, PROGRAM_AMOUNT, PROGRAM_CURRENCY, PROGRAM_PRICE, UPSELL_PAYMENT_LINK } from "./config.js";
import { applyCors, readJson, send } from "./http.js";
import { getStripe } from "./stripe.js";
import { planIntentResult, planUpsell } from "./upsell-guard.js";

function fallback(reason) {
  return { status: "requires_action", reason, url: UPSELL_PAYMENT_LINK };
}

async function loadState(stripe, sessionId) {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["line_items"]
  });
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
  let subscription = null;
  let paymentMethodId = "";
  if (subscriptionId) {
    subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ["default_payment_method"]
    });
    const pm = subscription.default_payment_method;
    paymentMethodId = typeof pm === "string" ? pm : pm?.id || "";
  }
  if (!paymentMethodId && customerId) {
    const methods = await stripe.paymentMethods.list({ customer: customerId, type: "card", limit: 1 });
    paymentMethodId = methods.data[0]?.id || "";
  }
  const priceIds = (session.line_items?.data || []).map((item) => item.price?.id).filter(Boolean);
  return { session, subscription, subscriptionId, customerId, paymentMethodId, priceIds };
}

export async function handleUpsell(stripe, sessionId) {
  if (!sessionId || !/^cs_(test|live)_/.test(sessionId)) {
    return { http: 400, body: { error: "bad_session" } };
  }

  const state = await loadState(stripe, sessionId);
  if (state.priceIds.length && !state.priceIds.includes(COMMUNITY_PRICE)) {
    return { http: 403, body: { error: "unknown_session" } };
  }
  const plan = planUpsell({
    session: state.session,
    subscription: state.subscription,
    paymentMethodId: state.paymentMethodId,
    flow: FLOW
  });

  if (plan.action === "reject") {
    return { http: plan.status, body: { error: plan.error } };
  }
  if (plan.action === "already") {
    return { http: 200, body: { status: "succeeded", payment_intent: plan.paymentIntentId } };
  }
  if (plan.action === "fallback") {
    return { http: 200, body: fallback(plan.reason) };
  }

  const intent = await stripe.paymentIntents.create({
    amount: PROGRAM_AMOUNT,
    currency: PROGRAM_CURRENCY,
    customer: state.customerId,
    payment_method: plan.paymentMethodId,
    off_session: true,
    confirm: true,
    description: "Sales.io Program",
    automatic_tax: { enabled: true },
    metadata: {
      flow: FLOW,
      checkout_session: sessionId,
      price: PROGRAM_PRICE
    }
  }, {
    idempotencyKey: `cm-sprint-upsell-${sessionId}`
  });

  if (state.subscriptionId) {
    await stripe.subscriptions.update(state.subscriptionId, {
      metadata: {
        cm_sprint_upsell_pi: intent.id,
        cm_sprint_upsell_status: intent.status === "succeeded" ? "succeeded" : intent.status
      }
    });
  }

  const result = planIntentResult(intent);
  if (result.action === "already") {
    return { http: 200, body: { status: "succeeded", payment_intent: intent.id } };
  }
  if (result.action === "processing") {
    return { http: 200, body: { status: "processing", payment_intent: intent.id } };
  }
  return { http: 200, body: fallback(result.reason) };
}

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST" && req.method !== "GET") {
    send(res, 405, { error: "method_not_allowed" });
    return;
  }

  try {
    const stripe = getStripe();
    const body = req.method === "POST" ? await readJson(req) : {};
    const fromUrl = (() => {
      try {
        return new URL(req.url || "", "https://reports.sales.io").searchParams.get("session_id") || "";
      } catch {
        return "";
      }
    })();
    const sessionId = body.session_id || req.query?.session_id || fromUrl;
    if (!sessionId || !/^cs_(test|live)_/.test(sessionId)) {
      send(res, 400, { error: "bad_session" });
      return;
    }
    if (req.method === "GET") {
      const state = await loadState(stripe, sessionId);
      const plan = planUpsell({
        session: state.session,
        subscription: state.subscription,
        paymentMethodId: state.paymentMethodId,
        flow: FLOW
      });
      if (plan.action === "reject") {
        send(res, plan.status, { error: plan.error });
        return;
      }
      if (plan.action === "already") {
        send(res, 200, { status: "succeeded", payment_intent: plan.paymentIntentId });
        return;
      }
      send(res, 200, { status: "ready" });
      return;
    }
    const result = await handleUpsell(stripe, sessionId);
    send(res, result.http, result.body);
  } catch (error) {
    if (error?.code === "authentication_required" || error?.raw?.code === "authentication_required") {
      send(res, 200, fallback("authentication_required"));
      return;
    }
    const status = error.statusCode || 500;
    send(res, status, { error: status === 503 ? "not_configured" : "upsell_failed" });
  }
}
