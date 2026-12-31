import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Fiber, Layer, Result, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as WorkerService from "./worker-service";

class Refused extends Schema.TaggedError<Refused>()("Refused", {
  number: Schema.Finite,
}) {}

/** A service that doubles numbers, and refuses those below zero. */
class Doubling extends RpcGroup.make(
  Rpc.make("double", {
    payload: { number: Schema.Finite },
    success: Schema.Finite,
    error: Refused,
  }),
) {}

const answerFor = (number: number) =>
  number < 0
    ? Result.fail(new Refused({ number }))
    : Result.succeed(number * 2);

const doubling = Doubling.toLayer({
  double: ({ number }) => Effect.fromResult(answerFor(number)),
});

/** Workers of this service, on the other end of a channel of the platform. */
const spawning = Effect.gen(function* () {
  const running: Array<Fiber.Fiber<never, unknown>> = [];
  const ports: MessagePort[] = [];
  yield* Effect.addFinalizer(() =>
    Effect.andThen(
      Fiber.interruptAll(running),
      Effect.sync(() => ports.forEach((port) => port.close())),
    ),
  );
  const spawn = () => {
    const { port1, port2 } = new MessageChannel();
    ports.push(port1, port2);
    const server = WorkerService.layer(
      Doubling,
      BrowserWorkerRunner.layerMessagePort(port2),
    ).pipe(Layer.provide(doubling));
    running.push(Effect.runFork(Layer.launch(server)));
    return port1;
  };
  return { spawn, running };
});

const numbers = fc.array(fc.integer(), { minLength: 1, maxLength: 5 });

describe("connect", () => {
  it("answers and refuses as the service does, with one worker for all", async () => {
    await fc.assert(
      fc.asyncProperty(numbers, async (asked) => {
        const { answers, started } = await Effect.gen(function* () {
          const { spawn, running } = yield* spawning;
          const ask = yield* WorkerService.connect(Doubling, { spawn });
          const before = running.length;
          const answers = yield* Effect.forEach(asked, (number) =>
            Effect.result(ask((service) => service.double({ number }))),
          );
          return { answers, started: [before, running.length] };
        }).pipe(Effect.scoped, Effect.runPromise);
        expect(answers).toEqual(asked.map(answerFor));
        expect(started).toEqual([0, 1]);
      }),
      { numRuns: 10 },
    );
  });

  it("starts another worker after one that rested", async () => {
    await fc.assert(
      fc.asyncProperty(numbers, async (asked) => {
        const started = await Effect.gen(function* () {
          const { spawn, running } = yield* spawning;
          const options = { spawn, rest: 1 };
          const ask = yield* WorkerService.connect(Doubling, options);
          for (const number of asked) {
            yield* Effect.result(ask((service) => service.double({ number })));
            yield* Effect.sleep(20);
          }
          return running.length;
        }).pipe(Effect.scoped, Effect.runPromise);
        expect(started).toBe(asked.length);
      }),
      { numRuns: 5 },
    );
  });

  it("says that a worker is lost, and asks a new one the next time", async () => {
    await fc.assert(
      fc.asyncProperty(fc.nat(3), fc.nat(), async (broken, number) => {
        let left = broken;
        const answers = await Effect.gen(function* () {
          const { spawn } = yield* spawning;
          const ask = yield* WorkerService.connect(Doubling, {
            spawn: () => {
              if (left-- > 0) throw new Error("no memory");
              return spawn();
            },
          });
          return yield* Effect.forEach(Array.from({ length: broken + 1 }), () =>
            Effect.result(ask((service) => service.double({ number }))),
          );
        }).pipe(Effect.scoped, Effect.runPromise);
        const last = answers.pop();
        expect(last).toEqual(answerFor(number));
        for (const answer of answers) {
          expect(answer).toMatchObject({ failure: { _tag: "ServiceLost" } });
        }
      }),
      { numRuns: 5 },
    );
  });
});
