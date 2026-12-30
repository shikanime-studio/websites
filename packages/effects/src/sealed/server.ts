import type { AddedEffect } from "@shikanime-studio/images/added-effect";
import type { WorkerRunner } from "effect/workers";
import type { Answer } from "./answer";
import {
  AddedEffectSchema,
  EffectDeclarationSchema,
} from "@shikanime-studio/images/added-effect";
import { EffectFormat } from "@shikanime-studio/images/effect-layout";
import { Effect, Layer, Schema } from "effect";
import { RpcServer } from "effect/rpc";
import { compile } from "./compile";
import { EffectProblem, SealedRpcs } from "./contract";

const notAnEffect = ({ message }: Schema.SchemaError) =>
  new EffectProblem({ kind: "shape", message });

/** What came of compiling, if it is an effect that Fade can draw. */
export const effectIn = Effect.fnUntraced(function* (
  answer: Answer,
): Effect.fn.Return<AddedEffect, EffectProblem> {
  const { declaration } = answer;
  if ("problem" in answer) {
    const { problem } = answer;
    // A wrong slider is the reason, and what came of it only confuses.
    if (problem.kind === "shader" && declaration !== undefined) {
      yield* Schema.decodeUnknownEffect(EffectDeclarationSchema)(
        declaration,
      ).pipe(Effect.mapError(notAnEffect));
    }
    return yield* new EffectProblem(problem);
  }
  return yield* Schema.decodeUnknownEffect(AddedEffectSchema)({
    format: EffectFormat,
    declaration,
    code: answer.code,
  }).pipe(Effect.mapError(notAnEffect));
});

/** Answers requests, with something that compiles. */
export const serverLayer = (
  runner: Layer.Layer<WorkerRunner.WorkerRunnerPlatform>,
  compiled: (source: string) => Answer = compile,
) =>
  RpcServer.layer(SealedRpcs).pipe(
    Layer.provide(
      SealedRpcs.toLayer({
        compile: ({ source }) =>
          Effect.suspend(() => effectIn(compiled(source))),
      }),
    ),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
  );
