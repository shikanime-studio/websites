import * as Clipboard from "@effect/platform-browser/Clipboard";
import { Effect, Fiber, Stream } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { Copying, copying } from "./copying";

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
      const told: Copying[] = [];
      await Effect.runPromise(
        Effect.gen(function* () {
          const fiber = yield* Effect.forkChild(
            Stream.runForEach(copying(text), (state) =>
              Effect.sync(() => told.push(state)),
            ),
            { startImmediately: true },
          );
          yield* TestClock.adjust("1 second");
          expect(told).toEqual([isOpen ? Copying.Copied() : Copying.Refused()]);
          yield* TestClock.adjust("1 second");
          yield* Fiber.join(fiber);
        }).pipe(
          Effect.provideService(Clipboard.Clipboard, clipboard(kept, isOpen)),
          Effect.provide(TestClock.layer()),
        ),
      );
      expect(told.at(-1)).toEqual(Copying.Rest());
      expect(kept).toEqual(isOpen ? [text] : []);
    }),
  );
});
