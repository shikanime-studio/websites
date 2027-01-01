// @vitest-environment node
import {
  AddedEurosSchema,
  PaymentsAway,
} from "@shikanime-studio/accounts-sdk/own-credit";
import { Cause, Duration, Effect, Exit, Fiber, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startPayment } from "./checkout";
import { purpose } from "./stripe-event";

beforeAll(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterAll(() => vi.restoreAllMocks());

const site = "https://accounts.test";
const payment = fc.record({
  person: fc.uuid(),
  euros: fc.constantFrom(...AddedEurosSchema.literals),
  site: fc.constant(site),
  stripePatience: fc.constant(Duration.seconds(10)),
});
/** A server that never answers. */
const silence = new Promise<Response>(() => {});
const url = "https://checkout.stripe.com/c/pay/cs_test_1";

type Asked = Parameters<typeof startPayment>[1];
const start = (send: typeof fetch, key: string, asked: Asked) =>
  startPayment(Effect.succeed(Redacted.make(key)), asked).pipe(
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.runPromiseExit,
  );

it("asks Stripe for the amount, and names nobody but by their id", async () => {
  await fc.assert(
    fc.asyncProperty(payment, async (asked) => {
      const send = vi.fn<typeof fetch>(() =>
        Promise.resolve(Response.json({ id: "cs_test_1", url })),
      );
      expect(await start(send, "sk_test_1", asked)).toEqual(
        Exit.succeed({ url }),
      );
      const [address, init] = send.mock.calls[0] ?? [];
      const form = new URLSearchParams(String(init?.body));
      expect(address).toBe("https://api.stripe.com/v1/checkout/sessions");
      expect(form.get("client_reference_id")).toBe(asked.person);
      expect(form.get("payment_intent_data[metadata][purpose]")).toBe(purpose);
      expect(form.get("line_items[0][price_data][unit_amount]")).toBe(
        String(asked.euros * 100),
      );
      expect(form.get("success_url")).toBe(
        `${site}/settings/usage?paid={CHECKOUT_SESSION_ID}`,
      );
      expect([...form.keys()].join(" ")).not.toMatch(/email|name\b(?!\])/);
    }),
    { numRuns: 20 },
  );
});

it("never sends a key for real money", async () => {
  const key = fc.oneof(
    fc.string(),
    fc.string().map((rest) => `sk_live_${rest}`),
    fc.string().map((rest) => `rk_live_sk_test_${rest}`),
  );
  await fc.assert(
    fc.asyncProperty(payment, key, async (asked, key) => {
      fc.pre(!/^(?:sk|rk)_test_/.test(key));
      const send = vi.fn<typeof fetch>();
      const exit = await start(send, key, asked);
      expect(Exit.isFailure(exit)).toBe(true);
      expect(send).not.toHaveBeenCalled();
    }),
  );
});

it("leads nowhere but to Stripe, and says when Stripe is away", async () => {
  const answer = fc.constantFrom<() => Promise<Response>>(
    () => Promise.reject(new TypeError("unreachable")),
    () => Promise.resolve(Response.json({ error: {} }, { status: 401 })),
    () => Promise.resolve(new Response("<html>")),
    () => Promise.resolve(Response.json({ url: null })),
    () => Promise.resolve(Response.json({ url: `https://a.test/?${url}` })),
    () =>
      Promise.resolve(
        Response.json({ url: "https://checkout.stripe.com.a.test/" }),
      ),
  );
  await fc.assert(
    fc.asyncProperty(payment, answer, async (asked, send) => {
      const exit = await start(send, "sk_test_1", asked);
      expect(Exit.isFailure(exit) && Cause.squash(exit.cause)).toBeInstanceOf(
        PaymentsAway,
      );
    }),
    { numRuns: 30 },
  );
});

it("waits for Stripe for as long as was decided, and no longer", async () => {
  await fc.assert(
    fc.asyncProperty(
      payment,
      fc.integer({ min: 1, max: 60_000 }),
      async (asked, millis) => {
        const exit = await Effect.gen(function* () {
          const starting = yield* startPayment(
            Effect.succeed(Redacted.make("sk_test_1")),
            { ...asked, stripePatience: Duration.millis(millis) },
          ).pipe(
            Effect.provideService(FetchHttpClient.Fetch, () => silence),
            Effect.exit,
            Effect.forkChild,
          );
          yield* TestClock.adjust(Duration.millis(millis - 1));
          expect(starting.pollUnsafe()).toBeUndefined();
          yield* TestClock.adjust(Duration.millis(1));
          return yield* Fiber.join(starting);
        }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise);
        expect(Exit.isFailure(exit) && Cause.squash(exit.cause)).toBeInstanceOf(
          PaymentsAway,
        );
      },
    ),
    { numRuns: 20 },
  );
});
