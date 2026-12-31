import type { AddedEffect } from "@shikanime-studio/images/added-effect";
import type { WorkerRunner } from "effect/workers";
import type { ActionRequest } from "../added-action";
import type { Answer } from "./answer";
import {
  AddedEffectSchema,
  EffectDeclarationSchema,
} from "@shikanime-studio/images/added-effect";
import { EffectFormat } from "@shikanime-studio/images/effect-layout";
import { Effect, Layer, Schema } from "effect";
import { RpcServer } from "effect/rpc";
import { ActionDeclarationSchema, ChangesSchema } from "../added-action";
import { act, describe } from "./act";
import { compile } from "./compile";
import { EffectProblem, SealedRpcs } from "./contract";
import { problemFrom } from "./refused";

const notRight = ({ message }: Schema.SchemaError) =>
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
      ).pipe(Effect.mapError(notRight));
    }
    return yield* new EffectProblem(problem);
  }
  return yield* Schema.decodeUnknownEffect(AddedEffectSchema)({
    format: EffectFormat,
    ...answer,
  }).pipe(Effect.mapError(notRight));
});

const followed = (run: () => unknown) =>
  Effect.try({
    try: run,
    catch: (error) => new EffectProblem(problemFrom(error)),
  });

/** What an action says of itself, if it is right. */
export const actionIn = Effect.fnUntraced(function* (source: string) {
  const declaration = yield* followed(() => describe(source));
  return yield* Schema.decodeUnknownEffect(ActionDeclarationSchema)(
    declaration,
    // Else a name that can't be one goes missing without a word.
    { onExcessProperty: "error" },
  ).pipe(Effect.mapError(notRight));
});

/** What an action does with these photos, if it is something Fade can do. */
export const changesOf = Effect.fnUntraced(function* (
  source: string,
  request: ActionRequest,
) {
  const changes = yield* followed(() => act(source, request));
  return yield* Schema.decodeUnknownEffect(ChangesSchema)(changes, {
    onExcessProperty: "error",
  }).pipe(Effect.mapError(notRight));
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
        describe: ({ source }) => actionIn(source),
        act: ({ source, request }) => changesOf(source, request),
      }),
    ),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
  );
