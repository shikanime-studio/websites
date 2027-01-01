import type { AddedEffect } from "@shikanime-studio/images";
import type { Trouble } from "./own-effects";
import { compileEffect } from "@shikanime-studio/effects";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import { bringPictures } from "./bring-pictures";

/** Making an effect, and finding out whether it draws. */

export const readSource = (source: string) =>
  Effect.mapError(
    compileEffect(source),
    ({ kind, message, line, column }): Trouble => ({
      ...{ kind, message, line, column },
    }),
  );

/** As long as the first drawing of a slow GPU may take. */
const TrialPatience = "20 seconds";

/** Draws a small picture with it, before a photo is drawn with it. */
export const tryDrawing = Effect.fnUntraced(function* (effect: AddedEffect) {
  const slow: Trouble = { kind: "slow", message: "" };
  yield* Effect.mapError(bringPictures(effect), (): Trouble => ({
    kind: "picture",
    message: "",
  }));
  const engine = yield* PhotoEngine;
  yield* engine.tryEffect(effect).pipe(
    Effect.timeoutOrElse({
      duration: TrialPatience,
      orElse: () => Effect.fail(slow),
    }),
    Effect.catchTags({
      EffectRefused: ({ message }) =>
        Effect.fail<Trouble>({ kind: "refused", message }),
      // Photos show without their edits here. The effect is as good as any.
      NoGpu: () => Effect.void,
      // The browser stops a GPU that does not answer.
      DrawFailed: () => Effect.fail(slow),
    }),
    Effect.mapError((error): Trouble =>
      "_tag" in error ? { kind: "refused", message: error.message } : error,
    ),
  );
});
