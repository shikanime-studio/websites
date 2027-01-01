// @vitest-environment node
import type { PaidSession } from "../../testings/stripe";
import { microsPerEuro } from "@shikanime-studio/accounts-sdk/prices";
import { Duration, Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { openDatabase } from "../../testings/database";
import { addPeople } from "../../testings/people";
import {
  paidEvent,
  refundedEvent,
  signatureOf,
  webhookSecret,
} from "../../testings/stripe";
import { leftOf } from "./ledger";
import { answerStripe } from "./webhook";

beforeAll(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterAll(() => vi.restoreAllMocks());

const stripeClocksApart = Duration.minutes(2);
const secret = Effect.succeed(Redacted.make(webhookSecret));

async function opened() {
  const db = openDatabase();
  await addPeople(db, ["ann"]);
  const tell = async (body: string, signature: string | null) => {
    const headers = new Headers();
    if (signature !== null) headers.set("stripe-signature", signature);
    const request = new Request("https://accounts.test/api/stripe", {
      ...{ method: "POST", headers, body },
    });
    const answer = await Effect.runPromise(
      answerStripe(request, { db, secret, stripeClocksApart }),
    );
    return answer.status;
  };
  return { db, tell, left: () => Effect.runPromise(leftOf(db, "ann")) };
}

const micros = (cents: number) => (cents * microsPerEuro) / 100;
const cents = fc.integer({ min: 1, max: 10_000 });
const paid: fc.Arbitrary<PaidSession> = cents.map((cents) => ({
  ...{ session: "cs_test_1", payment: "pi_1", person: "ann" },
  cents,
}));

it("adds what was paid once, however often Stripe says it", async () => {
  await fc.assert(
    fc.asyncProperty(
      paid,
      fc.integer({ min: 1, max: 3 }),
      async (session, times) => {
        const { tell, left } = await opened();
        const body = paidEvent(session);
        for (let time = 0; time < times; time++) {
          expect(await tell(body, signatureOf(body))).toBe(204);
        }
        expect(await left()).toBe(micros(session.cents));
      },
    ),
    { numRuns: 30 },
  );
});

it("takes back what was refunded, in whatever order it is told", async () => {
  const refunds = fc.array(fc.nat(10_000), { minLength: 1, maxLength: 4 });
  await fc.assert(
    fc.asyncProperty(paid, refunds, async (session, totals) => {
      const { tell, left } = await opened();
      const bodies = [
        paidEvent(session),
        ...totals.map((total) => refundedEvent(session.payment, total)),
      ];
      for (const body of bodies) await tell(body, signatureOf(body));
      expect(await left()).toBe(micros(session.cents - Math.max(...totals)));
    }),
    { numRuns: 30 },
  );
});

it("lets Stripe say a refund again when it comes before its payment", async () => {
  await fc.assert(
    fc.asyncProperty(paid, fc.nat(10_000), async (session, total) => {
      const { tell, left } = await opened();
      const refund = refundedEvent(session.payment, total);
      expect(await tell(refund, signatureOf(refund))).toBe(409);
      expect(await left()).toBe(0);
      const payment = paidEvent(session);
      expect(await tell(payment, signatureOf(payment))).toBe(204);
      expect(await tell(refund, signatureOf(refund))).toBe(204);
      expect(await left()).toBe(micros(session.cents - total));
    }),
    { numRuns: 20 },
  );
});

it("believes only what Stripe signed just now, in its test mode", async () => {
  const { tell, left } = await opened();
  await fc.assert(
    fc.asyncProperty(
      paid,
      fc.integer({ min: Duration.toSeconds(stripeClocksApart) + 5, max: 1e6 }),
      fc.boolean(),
      async (session, late, isLate) => {
        const body = paidEvent(session);
        const now = Math.floor(Date.now() / 1000);
        const live = paidEvent(session, { isLive: true });
        const forged: [string, string | null][] = [
          [body, null],
          [body, ""],
          [body, signatureOf(body, now, "another secret")],
          [body, signatureOf(body, isLate ? now - late : now + late)],
          [`${body} `, signatureOf(body)],
          [body, signatureOf(body).replace(`t=${String(now)}`, "t=x")],
          [live, signatureOf(live)],
        ];
        for (const [said, signature] of forged) {
          expect(await tell(said, signature)).toBe(400);
        }
      },
    ),
    { numRuns: 15 },
  );
  expect(await left()).toBe(0);
});

it("leaves alone what is unpaid, for something else, or of another kind", async () => {
  const { tell, left } = await opened();
  await fc.assert(
    fc.asyncProperty(paid, fc.string(), async (session, type) => {
      for (const body of [
        paidEvent(session, { status: "unpaid" }),
        paidEvent(session, { isForCredit: false }),
        paidEvent(session, { type: `x.${type}` }),
        refundedEvent("pi_of_something_else", session.cents, {
          isForCredit: false,
        }),
      ]) {
        expect(await tell(body, signatureOf(body))).toBe(204);
      }
    }),
    { numRuns: 15 },
  );
  expect(await left()).toBe(0);
});

it("lets Stripe send again what it can't read", async () => {
  const { tell } = await opened();
  const body = paidEvent({
    ...{ session: "", payment: "pi", person: "ann", cents: 1 },
  });
  expect(await tell(body, signatureOf(body))).toBe(422);
  expect(await tell("{", signatureOf("{"))).toBe(422);
});
