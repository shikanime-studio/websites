import { Clock, Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { afterEach, expect, it, vi } from "vitest";
import { Unavailable } from "./errors";
import { patiently, patientlyOnline } from "./requests";

afterEach(() => void vi.unstubAllGlobals());

/** How often something that never answers is asked for. */
const triesOf = (onLine: boolean | undefined) =>
  Effect.gen(function* () {
    vi.stubGlobal("navigator", onLine === undefined ? undefined : { onLine });
    let tries = 0;
    const asked = Effect.suspend(() => {
      tries += 1;
      return Effect.fail(new Unavailable({ message: "away" }));
    });
    const waiting = yield* Effect.forkChild(
      Effect.flip(patientlyOnline(asked)),
    );
    yield* TestClock.adjust("1 minute");
    expect((yield* Fiber.join(waiting))._tag).toBe("Unavailable");
    return tries;
  }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise);

it("asks again only while there may be a connection", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(true, false, undefined),
      async (onLine) => {
        const tries = await triesOf(onLine);
        expect(tries > 1).toBe(onLine !== false);
      },
    ),
  );
});

it("asks again as often as it is told, and waits twice as long each time", async () => {
  const again = fc.record({
    pause: fc.integer({ min: 1, max: 10_000 }),
    times: fc.nat(6),
  });
  await fc.assert(
    fc.asyncProperty(again, async ({ pause, times }) => {
      const askedAt: number[] = [];
      const asked = Effect.flatMap(Clock.currentTimeMillis, (now) => {
        askedAt.push(now);
        return Effect.fail(new Unavailable({ message: "Away" }));
      });
      await Effect.runPromise(
        Effect.gen(function* () {
          const asking = yield* Effect.forkChild(
            Effect.flip(patiently(asked, { pause, times })),
            { startImmediately: true },
          );
          yield* TestClock.adjust(pause * 2 ** times);
          yield* Fiber.join(asking);
        }).pipe(Effect.provide(TestClock.layer())),
      );
      const waits = Array.from({ length: times }, (_, at) => pause * 2 ** at);
      expect(askedAt.slice(1).map((at, one) => at - askedAt[one]!)).toEqual(
        waits,
      );
    }),
  );
});
