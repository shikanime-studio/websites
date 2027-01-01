import type { AddedEffect } from "@shikanime-studio/images";
import type { Trouble } from "../effects/own-effects";
import type { Values } from "../plugins/tried";
import { Tool } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { ChangeTool, refusalOf } from "./making-words";

/** The one thing that a model can do to an effect: write it again. */

const Change = Schema.Struct({
  code: Schema.String,
  /** For the person to read. */
  said: Schema.String,
  /** Where the sliders show the change. */
  shown: Schema.optionalKey(Schema.Record(Schema.String, Schema.Finite)),
});

const inputSchema = {
  type: "object",
  properties: {
    code: { type: "string", description: "All of the new code" },
    said: {
      type: "string",
      description:
        "What changed, in one short sentence in the language of the person, with the names of new sliders",
    },
    shown: {
      type: "object",
      description: "For each slider, a value at which the change shows well",
      additionalProperties: { type: "number" },
    },
  },
  required: ["code", "said", "shown"],
  additionalProperties: false,
};

/** Some models put code in a fence, also where only code belongs. */
const Fence = /^\s*```\w*\n([\s\S]*?)\n?```\s*$/;
export const withoutFence = (code: string): string =>
  Fence.exec(code)?.[1] ?? code;

export interface Made {
  readonly source: string;
  readonly effect: AddedEffect;
  readonly said: string;
  readonly shown: Values;
}

interface ChangeToolOptions<R> {
  /** The code that is to change. */
  readonly source: string;
  /** A label that another effect has. */
  readonly other: string | undefined;
  /** The code as Fade wants it, under the id that it is to have. */
  readonly tidy: (code: string) => string;
  /** Makes the effect, and draws with it. */
  readonly make: (source: string) => Effect.Effect<AddedEffect, Trouble, R>;
  /** The model is told that it is done when this ends. */
  readonly onMade: (made: Made) => Effect.Effect<void>;
}

const refuse = (message: string) => Effect.fail(new Tool.Refused({ message }));

const sameLabel = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

export const changeTool = Effect.fnUntraced(function* <R>({
  source: before,
  other,
  tidy,
  make,
  onMade,
}: ChangeToolOptions<R>) {
  const context = yield* Effect.context<R>();
  const run = Effect.fnUntraced(function* (input: unknown) {
    const change = yield* Schema.decodeUnknownEffect(Change)(input).pipe(
      Effect.catch(({ message }) => refuse(message)),
    );
    const source = tidy(withoutFence(change.code));
    if (source === before) {
      return yield* refuse("This is the code as it was. Change it.");
    }
    const effect = yield* make(source).pipe(
      Effect.catch((trouble) => refuse(refusalOf(trouble))),
    );
    if (other !== undefined && sameLabel(effect.declaration.label, other)) {
      return yield* refuse(
        `The label ${JSON.stringify(other)} is taken. Give the effect another one, and send the whole code again.`,
      );
    }
    const { said, shown = {} } = change;
    yield* onMade({ source, effect, said, shown });
    return "Done.";
  }, Effect.provide(context));
  return {
    ...{ name: ChangeTool, run, inputSchema },
    description: "Replaces the code of the effect, once that works.",
  } satisfies Tool.Tool;
});
