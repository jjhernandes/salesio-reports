import test from "node:test";
import assert from "node:assert/strict";
import { planIntentResult, planUpsell } from "../api/upsell-guard.js";

const flow = "cm-sprint";

test("rejects a session that is not this funnel", () => {
  const plan = planUpsell({ session: { metadata: { flow: "other" }, payment_status: "paid" }, flow });
  assert.equal(plan.action, "reject");
  assert.equal(plan.error, "unknown_session");
});

test("rejects an unpaid session", () => {
  const plan = planUpsell({
    session: { metadata: { flow }, payment_status: "unpaid" },
    paymentMethodId: "pm_123",
    flow
  });
  assert.equal(plan.action, "reject");
  assert.equal(plan.error, "unpaid");
});

test("does not charge a session that already has a succeeded upsell", () => {
  const plan = planUpsell({
    session: { metadata: { flow }, payment_status: "paid" },
    subscription: { metadata: { cm_sprint_upsell_status: "succeeded", cm_sprint_upsell_pi: "pi_done" } },
    paymentMethodId: "pm_123",
    flow
  });
  assert.equal(plan.action, "already");
  assert.equal(plan.paymentIntentId, "pi_done");
});

test("falls back when authentication is still required", () => {
  const plan = planUpsell({
    session: { metadata: { flow }, payment_status: "paid" },
    subscription: { metadata: { cm_sprint_upsell_status: "requires_action", cm_sprint_upsell_pi: "pi_3ds" } },
    paymentMethodId: "pm_123",
    flow
  });
  assert.equal(plan.action, "fallback");
});

test("falls back when no saved card exists", () => {
  const plan = planUpsell({
    session: { metadata: { flow }, payment_status: "paid" },
    subscription: { metadata: {} },
    paymentMethodId: "",
    flow
  });
  assert.equal(plan.action, "fallback");
  assert.equal(plan.reason, "no_payment_method");
});

test("charges once when the session is paid and a card is saved", () => {
  const plan = planUpsell({
    session: { metadata: { flow }, payment_status: "paid" },
    subscription: { metadata: {} },
    paymentMethodId: "pm_123",
    flow
  });
  assert.deepEqual(plan, { action: "charge", paymentMethodId: "pm_123" });
});

test("a succeeded PaymentIntent is not charged again", () => {
  assert.equal(planIntentResult({ id: "pi_1", status: "succeeded" }).action, "already");
  assert.equal(planIntentResult({ id: "pi_2", status: "requires_action" }).action, "fallback");
});
