/// <reference path="./virtual.d.ts" />
import type { AddedEffect } from "@shikanime-studio/images";
import {
  AddedEffectSchema,
  EffectDeclarationSchema,
  EffectFormat,
} from "@shikanime-studio/images";
import { Effect, Option, Schema } from "effect";
import { runSealed } from "./seal";
import { ProblemKinds } from "./sealed/answer";

/** Why there is no effect, as data, for people and for whatever writes code. */
export class EffectProblem extends Schema.TaggedError<EffectProblem>()(
  "EffectProblem",
  {
    kind: Schema.Literals(ProblemKinds),
    message: Schema.String,
    line: Schema.optionalKey(Schema.Int),
    column: Schema.optionalKey(Schema.Int),
  },
) {}

const Declared = Schema.optionalKey(Schema.Unknown);

/** What the worker may send. The effect decides what it does send. */
const AnswerSchema = Schema.Union([
  Schema.Struct({ declaration: Declared, code: Schema.String }),
  Schema.Struct({
    declaration: Declared,
    problem: Schema.Struct({
      kind: Schema.Literals(ProblemKinds),
      message: Schema.String,
      line: Schema.optionalKey(Schema.Int),
      column: Schema.optionalKey(Schema.Int),
    }),
  }),
]);

const notAnEffect = ({ message }: Schema.SchemaError) =>
  new EffectProblem({ kind: "shape", message });

/** What a worker answered, if it is an effect that Fade can draw. */
export const readAnswer = Effect.fnUntraced(function* (
  answer: unknown,
): Effect.fn.Return<AddedEffect, EffectProblem> {
  const read = yield* Schema.decodeUnknownEffect(AnswerSchema)(answer).pipe(
    Effect.mapError(notAnEffect),
  );
  if ("problem" in read) {
    const { problem, declaration } = read;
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
    declaration: read.declaration,
    code: read.code,
  }).pipe(Effect.mapError(notAnEffect));
});

/** Longer than anyone writes, and short enough to be read in a moment. */
export const MostSource = 100_000;

const loadScript = Effect.tryPromise({
  try: async () => (await import("virtual:sealed-effects")).default,
  catch: () =>
    new EffectProblem({
      kind: "unavailable",
      message: "What makes effects could not be loaded",
    }),
});

/** Makes an effect of its TypeScript, without ever running that in the page. */
export const compileEffect = Effect.fnUntraced(function* (
  source: string,
): Effect.fn.Return<AddedEffect, EffectProblem> {
  if (source.length > MostSource) {
    return yield* new EffectProblem({
      kind: "shape",
      message: `An effect has at most ${MostSource} characters`,
    });
  }
  const script = yield* loadScript;
  const answer = yield* runSealed(script, source);
  if (Option.isNone(answer)) {
    return yield* new EffectProblem({
      kind: "slow",
      message: "It did not end in time",
    });
  }
  return yield* readAnswer(answer.value);
});
