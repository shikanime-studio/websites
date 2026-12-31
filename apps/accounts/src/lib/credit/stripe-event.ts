import type { CreditPolicy } from "../policy";
import { Clock, Duration, Effect, Option, Redacted, Schema } from "effect";

/**
 * What Stripe tells this app, once it is sure that Stripe said it. See
 * https://docs.stripe.com/webhooks?verify=verify-manually.
 */

/** Stripe did not say this, or said it too long ago. */
export class NotFromStripe extends Schema.TaggedError<NotFromStripe>()(
  "NotFromStripe",
  {},
) {}

/** Stripe said it, in a way that this app does not know. */
export class UnknownEvent extends Schema.TaggedError<UnknownEvent>()(
  "UnknownEvent",
  { cause: Schema.Defect() },
) {}

type Clocks = Pick<CreditPolicy, "stripeClocksApart">;

const Id = Schema.NonEmptyString;
const Cents = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/** Marks the payments that are for credit, as an account can have others. */
export const purpose = "studio-credit";

const PaidCredit = Schema.Struct({
  id: Id,
  client_reference_id: Id,
  payment_intent: Id,
  payment_status: Schema.Literals(["paid", "unpaid", "no_payment_required"]),
  amount_total: Cents,
  currency: Schema.Literal("eur"),
  metadata: Schema.Struct({ purpose: Schema.Literal(purpose) }),
});

const Refunded = Schema.Struct({
  payment_intent: Schema.NullOr(Id),
  amount_refunded: Cents,
  metadata: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({ purpose: Schema.optionalKey(Schema.String) }),
    ),
  ),
});

const objectIn = <A extends Schema.Top>(object: A) =>
  Schema.Struct({ data: Schema.Struct({ object }) });

const Kind = Schema.fromJsonString(
  Schema.Struct({ type: Schema.String, livemode: Schema.Boolean }),
);
const Purpose = Schema.fromJsonString(
  objectIn(
    Schema.Struct({ metadata: Schema.Struct({ purpose: Schema.String }) }),
  ),
);
const PaidEvent = Schema.fromJsonString(objectIn(PaidCredit));
const RefundedEvent = Schema.fromJsonString(objectIn(Refunded));

/** What changes the credit of someone. Everything else is `Other`. */
export type StripeEvent =
  | {
      readonly _tag: "Paid";
      readonly session: string;
      readonly payment: string;
      readonly person: string;
      readonly cents: number;
    }
  | {
      readonly _tag: "Refunded";
      readonly payment: string;
      readonly cents: number;
      /** Whether the payment says so. An account can have others. */
      readonly isForCredit: boolean;
    }
  | { readonly _tag: "Other" };

const other: StripeEvent = { _tag: "Other" };

const unknown = Effect.mapError(
  (cause: unknown) => new UnknownEvent({ cause }),
);

const encoder = new TextEncoder();
const readHex = Schema.decodeUnknownOption(Schema.Uint8ArrayFromHex);

/** The time and the signatures of a `Stripe-Signature`. */
const partsOf = (header: string) => {
  const parts = header.split(",").map((part) => part.trim().split("="));
  const valuesOf = (name: string) =>
    parts.flatMap(([key, value]) =>
      key === name && value !== undefined ? [value] : [],
    );
  return { at: valuesOf("t")[0] ?? "", signatures: valuesOf("v1") };
};

const keyOf = (secret: Redacted.Redacted) =>
  Effect.promise(() =>
    crypto.subtle.importKey(
      "raw",
      encoder.encode(Redacted.value(secret)),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    ),
  );

const seconds = /^\d+$/;
const isRecent = (at: string, { stripeClocksApart }: Clocks) =>
  Effect.map(
    Clock.currentTimeMillis,
    (now) =>
      seconds.test(at) &&
      Math.abs(now / 1000 - Number(at)) <=
        Duration.toSeconds(stripeClocksApart),
  );

/** Whether one of the signatures is Stripe's, for this body at this time. */
const isSigned = Effect.fnUntraced(function* (
  { at, signatures }: ReturnType<typeof partsOf>,
  body: string,
  secret: Redacted.Redacted,
) {
  const key = yield* keyOf(secret);
  const signed = encoder.encode(`${at}.${body}`);
  const answers = yield* Effect.forEach(
    signatures.flatMap((signature) => Option.toArray(readHex(signature))),
    (signature) =>
      Effect.promise(() =>
        crypto.subtle.verify("HMAC", key, new Uint8Array(signature), signed),
      ),
  );
  return answers.includes(true);
});

const paid = Effect.fnUntraced(function* (body: string) {
  const marked = Schema.decodeUnknownOption(Purpose)(body);
  if (Option.getOrNull(marked)?.data.object.metadata.purpose !== purpose)
    return other;
  const { data } =
    yield* Schema.decodeUnknownEffect(PaidEvent)(body).pipe(unknown);
  const session = data.object;
  // A transfer from a bank says later whether it arrived.
  if (session.payment_status !== "paid") return other;
  return {
    _tag: "Paid" as const,
    session: session.id,
    payment: session.payment_intent,
    person: session.client_reference_id,
    cents: session.amount_total,
  };
});

const refunded = Effect.fnUntraced(function* (body: string) {
  const { data } =
    yield* Schema.decodeUnknownEffect(RefundedEvent)(body).pipe(unknown);
  const {
    payment_intent: payment,
    amount_refunded: cents,
    metadata,
  } = data.object;
  const isForCredit = metadata?.purpose === purpose;
  return payment === null
    ? other
    : { _tag: "Refunded" as const, payment, cents, isForCredit };
});

const readers: Readonly<
  Record<string, (body: string) => Effect.Effect<StripeEvent, UnknownEvent>>
> = {
  "checkout.session.completed": paid,
  "checkout.session.async_payment_succeeded": paid,
  "charge.refunded": refunded,
};

/**
 * Reads what Stripe sent. It fails with `NotFromStripe` for what Stripe did not
 * sign just now, and for real money: only the test mode is open.
 */
export const readEvent = Effect.fnUntraced(function* (
  { body, signature }: { body: string; signature: string | null },
  { secret, ...clocks }: { secret: Redacted.Redacted } & Clocks,
) {
  const parts = partsOf(signature ?? "");
  const isTheirs =
    (yield* isRecent(parts.at, clocks)) &&
    (yield* isSigned(parts, body, secret));
  if (!isTheirs) return yield* new NotFromStripe();
  const { type, livemode } =
    yield* Schema.decodeUnknownEffect(Kind)(body).pipe(unknown);
  if (livemode) return yield* new NotFromStripe();
  const read = Object.hasOwn(readers, type) ? readers[type] : undefined;
  return read ? yield* read(body) : other;
});
