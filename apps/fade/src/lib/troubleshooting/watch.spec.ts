import { Effect, Exit, Fiber, Layer, Logger, Tracer } from "effect";
import * as fc from "fast-check";
import { beforeEach, expect, it } from "vitest";
import { makeRecorder } from "./recorder";
import { endingOf, watchedLogger, watchedTracer } from "./watch";

beforeEach(() => sessionStorage.clear());

class Broken extends Error {
  override readonly name = "Broken";
}

const watching = () => {
  sessionStorage.clear();
  const recorder = makeRecorder(sessionStorage, () => 0);
  const layer = Layer.mergeAll(
    Logger.layer([watchedLogger(() => recorder)]),
    Layer.effect(
      Tracer.Tracer,
      Effect.map(Effect.tracer, (tracer) =>
        watchedTracer(tracer, () => recorder),
      ),
    ),
  );
  return { record: recorder.record, layer };
};

const word = fc.stringMatching(/^[a-z]{1,10}$/);
const outcomes = fc.constantFrom("done", "failed", "stopped");
const requests = {
  done: Effect.void,
  failed: Effect.fail(new Broken()),
  stopped: Effect.interrupt,
};

it("notes each request to someone else, and how it ended", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.tuple(word, outcomes, fc.boolean()), { maxLength: 10 }),
      async (all) => {
        const { record, layer } = watching();
        await Effect.runPromise(
          Effect.forEach(all, ([name, outcome, isOurs]) =>
            requests[outcome].pipe(
              Effect.withSpan(`RpcClient.${name}`, {
                kind: isOurs ? "internal" : "client",
              }),
              Effect.exit,
            ),
          ).pipe(Effect.provide(layer)),
        );
        const { work, running } = record();
        expect(running.size).toBe(0);
        const asked = all.filter(([, , isOurs]) => !isOurs);
        for (const name of new Set(asked.map(([name]) => name))) {
          const count = (outcome: string) =>
            asked.filter((one) => one[0] === name && one[1] === outcome).length;
          expect(work.get(name)?.count ?? 0).toBe(
            count("done") + count("failed"),
          );
          expect(work.get(name)?.failed ?? 0).toBe(count("failed"));
          expect(work.get(name)?.failure).toBe(
            count("failed") > 0 ? "Broken" : undefined,
          );
        }
        expect(work.size).toBeLessThanOrEqual(asked.length);
      },
    ),
  );
});

it("shows what runs, for as long as it does", async () => {
  await fc.assert(
    fc.asyncProperty(word, async (name) => {
      const { record, layer } = watching();
      await Effect.runPromise(
        Effect.gen(function* () {
          const fiber = yield* Effect.never.pipe(
            Effect.withSpan(name, { kind: "client" }),
            Effect.forkChild({ startImmediately: true }),
          );
          expect([...record().running.values()]).toMatchObject([{ name }]);
          yield* Fiber.interrupt(fiber);
          expect(record().running.size).toBe(0);
        }).pipe(Effect.provide(layer)),
      );
    }),
  );
});

it("lists what is logged as an error, and nothing else", async () => {
  const logs = {
    logError: Effect.logError,
    logInfo: Effect.logInfo,
    logWarning: Effect.logWarning,
  };
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom("logError", "logInfo", "logWarning"),
      word,
      async (level, text) => {
        const { record, layer } = watching();
        await Effect.runPromise(
          logs[level](text, new Broken()).pipe(Effect.provide(layer)),
        );
        expect(record().troubles).toMatchObject(
          level === "logError" ? [{ text, name: "Broken" }] : [],
        );
      },
    ),
  );
});

it("tells a mistake in the code from an end that was wanted", () => {
  expect(endingOf(Exit.die(new TypeError("x")))).toEqual({
    ...{ _tag: "failed", name: "TypeError" },
  });
  expect(endingOf(Exit.interrupt(1))).toEqual({ _tag: "stopped" });
});
