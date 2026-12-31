import { createHmac, randomUUID } from "node:crypto";
import { purpose } from "../lib/credit/stripe-event";

/** What Stripe sends, made and signed as it does. */

export const webhookSecret: string = randomUUID();

const eventOf = (type: string, object: object, livemode = false) =>
  JSON.stringify({ id: "evt_1", type, livemode, data: { object } });

export interface PaidSession {
  readonly session: string;
  readonly payment: string;
  readonly person: string;
  readonly cents: number;
}

/** Someone paid for credit, or for something else with another `purpose`. */
export const paidEvent = (
  { session, payment, person, cents }: PaidSession,
  {
    status = "paid",
    isLive = false,
    isForCredit = true,
    type = "checkout.session.completed",
  } = {},
) =>
  eventOf(
    type,
    {
      id: session,
      client_reference_id: person,
      payment_intent: payment,
      payment_status: status,
      amount_total: cents,
      currency: "eur",
      metadata: isForCredit ? { purpose } : {},
    },
    isLive,
  );

export const refundedEvent = (
  payment: string,
  cents: number,
  { isForCredit = true } = {},
) =>
  eventOf("charge.refunded", {
    id: `ch_${payment}`,
    payment_intent: payment,
    amount_refunded: cents,
    metadata: isForCredit ? { purpose } : {},
  });

export const signatureOf = (
  body: string,
  at = Math.floor(Date.now() / 1000),
  secret = webhookSecret,
) => {
  const signature = createHmac("sha256", secret)
    .update(`${String(at)}.${body}`)
    .digest("hex");
  // Stripe adds others, which prove nothing.
  return `t=${String(at)},v1=${signature},v0=${"0".repeat(64)},secret=whsec_*`;
};
