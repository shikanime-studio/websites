import type { Answer } from "./sealed/answer";
import { BrowserWorker, BrowserWorkerRunner } from "@effect/platform-browser";
import { connectPorts } from "@shikanime-studio/images/testings/port";
import { Effect, Layer, Schema } from "effect";
import { RpcClient } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import gradualEdits from "../listed/gradualEdits/action.ts?raw";
import {
  askToAct,
  askToDescribe,
  askWorker,
  compileEffect,
  EffectProblem,
} from "./compiler";
import { MostSource } from "./limits";
import { actionIn, changesOf, effectIn, serverLayer } from "./sealed/server";
import { anyRequest } from "./testings/added-action";
import { anyAnswer } from "./testings/answer";

const protocolOver = (port: MessagePort) =>
  RpcClient.layerProtocolWorker({ size: 1 }).pipe(
    Layer.provide(BrowserWorker.layer(() => port)),
  );

/** Asks a worker that compiles like this. */
const askOne = (source: string, compiled: (source: string) => Answer) => {
  const { page, worker } = connectPorts();
  const runner = BrowserWorkerRunner.layerMessagePort(worker);
  return Effect.gen(function* () {
    yield* Effect.forkScoped(Layer.launch(serverLayer(runner, compiled)));
    return yield* Effect.result(askWorker(source, protocolOver(page)));
  }).pipe(Effect.scoped, Effect.runPromise);
};

const readRequest = Schema.decodeUnknownOption(
  Schema.Tuple([
    Schema.Literal(0),
    Schema.Struct({ _tag: Schema.Literal("Request"), id: Schema.Unknown }),
  ]),
);

/** Asks a worker that says this, whatever it is asked. */
const askLiarFor = (
  asked: (
    protocol: ReturnType<typeof protocolOver>,
  ) => Effect.Effect<unknown, EffectProblem>,
  reply: (requestId: unknown) => unknown,
) => {
  const { page, worker } = connectPorts();
  worker.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    const request = readRequest(data);
    if (request._tag === "None") return;
    const message = [1, reply(request.value[1].id)];
    // As late as between a page and a worker, and not in the same moment.
    setTimeout(() => worker.postMessage(message), 0);
  });
  // It is there as soon as somebody listens.
  page.start = () => worker.postMessage([0]);
  return asked(protocolOver(page)).pipe(Effect.flip, Effect.runPromise);
};
const askLiar = (reply: (requestId: unknown) => unknown) =>
  askLiarFor((protocol) => askWorker("", protocol), reply);

describe("askWorker", () => {
  it("brings the text there, and what came of it back unchanged", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), anyAnswer, async (source, answer) => {
        const asked: string[] = [];
        const result = await askOne(source, (text) => {
          asked.push(text);
          return answer;
        });
        expect(asked).toEqual([source]);
        expect(result).toEqual(Effect.runSync(Effect.result(effectIn(answer))));
      }),
    );
  });

  it("takes nothing that is not in the contract, whatever the worker sends", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("Success", "Failure"),
        fc.anything(),
        async (_tag, value) => {
          const exit =
            _tag === "Success" ? { _tag, value } : { _tag, cause: value };
          const problem = await askLiar((requestId) => ({
            ...{ _tag: "Exit", requestId, exit },
          }));
          expect(problem).toBeInstanceOf(EffectProblem);
        },
      ),
    );
  });

  it("says so when the worker stops with an error", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ minLength: 1 }), async (defect) => {
        const problem = await askLiar(() => ({ _tag: "Defect", defect }));
        expect(problem).toMatchObject({ kind: "failed", message: defect });
      }),
    );
  });
});

/** Asks a worker as it is in the seal. */
const askReal = <A>(
  asked: (
    protocol: ReturnType<typeof protocolOver>,
  ) => Effect.Effect<A, EffectProblem>,
) => {
  const { page, worker } = connectPorts();
  const runner = BrowserWorkerRunner.layerMessagePort(worker);
  return Effect.gen(function* () {
    yield* Effect.forkScoped(Layer.launch(serverLayer(runner)));
    return yield* Effect.result(asked(protocolOver(page)));
  }).pipe(Effect.scoped, Effect.runPromise);
};

describe("askToDescribe and askToAct", () => {
  it("bring there and back what the worker makes of an action", async () => {
    expect(
      await askReal((protocol) => askToDescribe(gradualEdits, protocol)),
    ).toEqual(Effect.runSync(Effect.result(actionIn(gradualEdits))));
    await fc.assert(
      fc.asyncProperty(anyRequest, async (request) => {
        expect(
          await askReal((protocol) =>
            askToAct(gradualEdits, request, protocol),
          ),
        ).toEqual(
          Effect.runSync(Effect.result(changesOf(gradualEdits, request))),
        );
      }),
      { numRuns: 25 },
    );
  });

  it("take no answer that leaves a photo out", async () => {
    await fc.assert(
      fc.asyncProperty(anyRequest, fc.nat(9), async (request, count) => {
        fc.pre(count !== request.photos.length);
        const value = Array.from({ length: count }, () => ({}));
        const problem = await askLiarFor(
          (protocol) => askToAct("", request, protocol),
          (requestId) => ({
            ...{ _tag: "Exit", requestId, exit: { _tag: "Success", value } },
          }),
        );
        expect(problem).toBeInstanceOf(EffectProblem);
      }),
      { numRuns: 25 },
    );
  });
});

describe("compileEffect", () => {
  it("does not even start on a text without end", async () => {
    const long = " ".repeat(MostSource + 1);
    const problem = await Effect.runPromise(Effect.flip(compileEffect(long)));
    expect(problem.kind).toBe("shape");
  });
});
