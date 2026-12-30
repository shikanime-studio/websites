import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { afterEach, expect, it, vi } from "vitest";
import { Unavailable } from "./errors";
import { patientlyOnline } from "./requests";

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
