import type { CopyState } from "./use-copy";
import * as Clipboard from "@effect/platform-browser/Clipboard";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { copying } from "./use-copy";

const refusal = new Clipboard.ClipboardError({ message: "No", cause: null });

/** A clipboard that takes texts, or refuses each of them. */
const clipboard = (kept: string[], isOpen: boolean) =>
  Clipboard.make({
    read: Effect.fail(refusal),
    readString: Effect.sync(() => kept.at(-1) ?? ""),
    write: () => Effect.fail(refusal),
    writeString: (text) =>
      isOpen
        ? Effect.sync(() => {
            kept.push(text);
          })
        : Effect.fail(refusal),
  });

it("says how it went, and is quiet again after a while", async () => {
  await fc.assert(
    fc.asyncProperty(fc.string(), fc.boolean(), async (text, isOpen) => {
      const kept: string[] = [];
      const told: CopyState[] = [];
      await Effect.runPromise(
        Effect.gen(function* () {
          const fiber = yield* Effect.forkChild(
            copying(text, (state) => told.push(state)),
            { startImmediately: true },
          );
          yield* TestClock.adjust("1 second");
          expect(told).toEqual([isOpen ? "copied" : "refused"]);
          yield* TestClock.adjust("1 second");
          yield* Fiber.join(fiber);
        }).pipe(
          Effect.provideService(Clipboard.Clipboard, clipboard(kept, isOpen)),
          Effect.provide(TestClock.layer()),
        ),
      );
      expect(told.at(-1)).toBe("rest");
      expect(kept).toEqual(isOpen ? [text] : []);
    }),
  );
});
