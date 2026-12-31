import type { Email } from "./email";
import type { Binding } from "./mailer";
import { Duration, Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { emails } from "./internal/emails";
import { layerCloudflare, Mailer } from "./mailer";

type Taken = Parameters<Binding["send"]>[0];

const send = (
  email: Email,
  ...cloudflare: Parameters<typeof layerCloudflare>
) =>
  Mailer.pipe(
    Effect.flatMap((mailer) => mailer.send(email)),
    Effect.provide(layerCloudflare(...cloudflare)),
  );

const lineEnd = /[\n\r]/;

describe("cloudflare Email Service", () => {
  it("gets the email, with headers that end where they should", async () => {
    await fc.assert(
      fc.asyncProperty(emails, async (email) => {
        const taken: Taken[] = [];
        await Effect.runPromise(
          send(email, { send: (one) => Promise.resolve(taken.push(one)) }),
        );
        expect(taken).toHaveLength(1);
        const [one] = taken;
        expect(one).toMatchObject({
          to: email.to,
          text: email.text,
          html: email.html,
        });
        expect(one?.replyTo).toBe(email.replyTo);
        expect(one?.subject).not.toMatch(lineEnd);
        expect(one?.from.name).not.toMatch(lineEnd);
        expect(one?.headers["List-Unsubscribe"]).toBe(
          email.unsubscribe && `<${email.unsubscribe}>`,
        );
        expect(one?.headers["List-Unsubscribe-Post"]).toBe(
          email.unsubscribe && "List-Unsubscribe=One-Click",
        );
      }),
    );
  });

  it("tells an address that takes nothing from a service that is away", async () => {
    const ofTheAddress = fc.constantFrom(
      "E_RECIPIENT_NOT_ALLOWED",
      "E_RECIPIENT_PLAN_RESTRICTED",
      "E_RECIPIENT_SUPPRESSED",
    );
    const others = fc.constantFrom(
      "E_RATE_LIMIT_EXCEEDED",
      "E_DAILY_LIMIT_EXCEEDED",
      "E_DELIVERY_FAILED",
      "E_SENDER_DOMAIN_NOT_AVAILABLE",
    );
    await fc.assert(
      fc.asyncProperty(
        emails,
        fc.oneof(
          ofTheAddress.map((code) => ({ code, tag: "Refused" })),
          others.map((code) => ({ code, tag: "Unavailable" })),
          fc.constant({ code: undefined, tag: "Unavailable" }),
        ),
        async (email, { code, tag }) => {
          const error = Object.assign(new Error("No"), code ? { code } : {});
          const failure = await Effect.runPromise(
            Effect.flip(send(email, { send: () => Promise.reject(error) })),
          );
          expect(failure).toMatchObject({ _tag: tag, code: code ?? "UNKNOWN" });
        },
      ),
    );
  });

  it("does not wait for ever", async () => {
    await fc.assert(
      fc.asyncProperty(
        emails,
        fc.integer({ min: 1, max: 100 }),
        async (email, seconds) => {
          const patience = Duration.seconds(seconds);
          const failure = await Effect.runPromise(
            Effect.gen(function* () {
              const sending = yield* Effect.forkChild(
                Effect.flip(
                  send(
                    email,
                    { send: () => new Promise(() => {}) },
                    { patience },
                  ),
                ),
              );
              yield* TestClock.adjust(patience);
              return yield* Fiber.join(sending);
            }).pipe(Effect.provide(TestClock.layer())),
          );
          expect(failure).toMatchObject({
            _tag: "Unavailable",
            code: "TIMEOUT",
          });
        },
      ),
      { numRuns: 20 },
    );
  });
});
