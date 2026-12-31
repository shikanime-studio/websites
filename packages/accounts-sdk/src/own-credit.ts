import { Schema } from "effect";
import { microsPerEuro } from "./prices";

/** What someone sees of their own credit, in the pages of Accounts. */

/** What can be added at once, in euros. Less would mostly go to Stripe. */
export const AddedEurosSchema = Schema.Literals([5, 10, 20]);
export type AddedEuros = (typeof AddedEurosSchema)["Type"];

/**
 * With this, nobody can start to add more: it is for use, and not for saving.
 * Payments that are open at the same time can pass it, as all that was paid is
 * added.
 */
export const mostCreditMicros = 100 * microsPerEuro;

/** Why the credit went up or down. */
export const CreditReasonSchema = Schema.Literals([
  "added",
  "compute",
  "storage",
  "returned",
  "refunded",
]);
export type CreditReason = (typeof CreditReasonSchema)["Type"];

export const CreditEntrySchema = Schema.Struct({
  id: Schema.NonEmptyString,
  reason: CreditReasonSchema,
  /** Below zero for what was taken. */
  amountMicros: Schema.Int,
  /** In milliseconds. */
  at: Schema.Number,
});
export type CreditEntry = (typeof CreditEntrySchema)["Type"];

export const OwnCreditSchema = Schema.Union([
  /** Paying is an experiment that they are not part of. */
  Schema.TaggedStruct("Closed", {}),
  Schema.TaggedStruct("Open", {
    leftMicros: Schema.Int,
    /** The latest, the newest first. */
    entries: Schema.Array(CreditEntrySchema),
  }),
]);
export type OwnCredit = (typeof OwnCreditSchema)["Type"];

/** Where Stripe takes payments, and the only place that people are sent to. */
export const checkoutSite = "https://checkout.stripe.com";

export const CheckoutSchema = Schema.Struct({
  url: Schema.String.check(
    Schema.isPattern(/^https:\/\/checkout\.stripe\.com\//),
  ),
});

/** The id of the entry for a payment, by what Stripe calls its session. */
export const paymentEntryId = (session: string) => `stripe/${session}`;

/** With this, they would have more than anyone can. */
export class CreditFull extends Schema.TaggedError<CreditFull>()(
  "CreditFull",
  {},
) {}

/** Stripe did not answer, or refused. Nothing was paid. */
export class PaymentsAway extends Schema.TaggedError<PaymentsAway>()(
  "PaymentsAway",
  {},
) {}
