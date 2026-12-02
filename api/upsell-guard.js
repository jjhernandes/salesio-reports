// Pure decisions for the one-click upsell. No Stripe calls.

export function planUpsell({ session, subscription, paymentMethodId, flow }) {
  if (!session || session.metadata?.flow !== flow) {
    return { action: "reject", status: 403, error: "unknown_session" };
  }
  if (session.payment_status !== "paid") {
    return { action: "reject", status: 409, error: "unpaid" };
  }

  const saved = subscription?.metadata?.cm_sprint_upsell_pi || "";
  const savedStatus = subscription?.metadata?.cm_sprint_upsell_status || "";
  if (saved && savedStatus === "succeeded") {
    return { action: "already", paymentIntentId: saved };
  }
  if (saved && (savedStatus === "requires_action" || savedStatus === "processing")) {
    return { action: "fallback", paymentIntentId: saved, reason: savedStatus };
  }
  if (!paymentMethodId) {
    return { action: "fallback", reason: "no_payment_method" };
  }
  return { action: "charge", paymentMethodId };
}

export function planIntentResult(intent) {
  if (!intent) return { action: "fallback", reason: "missing_intent" };
  if (intent.status === "succeeded") {
    return { action: "already", paymentIntentId: intent.id };
  }
  if (intent.status === "processing") {
    return { action: "processing", paymentIntentId: intent.id };
  }
  if (intent.status === "requires_action" || intent.status === "requires_confirmation" || intent.status === "requires_payment_method") {
    return { action: "fallback", paymentIntentId: intent.id, reason: intent.status };
  }
  return { action: "fallback", paymentIntentId: intent.id, reason: intent.status || "failed" };
}
