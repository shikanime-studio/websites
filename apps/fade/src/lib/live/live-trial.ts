import type { Panel } from "@shikanime-studio/modules";
import type { Scope } from "effect";
import type { LiveModule } from "./live-modules";
import { Primitives, Running } from "@shikanime-studio/modules";
import { Deferred, Effect, Schema, Stream } from "effect";
import { PAGE_POLICY } from "../config";

/** Starting a module once, before it is anywhere in Fade. */

/** Why it is not taken, in words for who wrote it. */
export class NotAModule extends Schema.TaggedError<NotAModule>()("NotAModule", {
  message: Schema.String,
}) {}

const refuse = (message: string) => Effect.fail(new NotAModule({ message }));

/** It gets nothing of the person here. What it keeps now is gone after. */
const nothing = new Primitives.NotDone({ message: "This is only a trial" });
const primitives: Primitives.Primitives = {
  ...{ look: Effect.fail(nothing), know: Effect.fail(nothing) },
  ...{ edit: () => Effect.fail(nothing), send: () => Effect.fail(nothing) },
  ...{ kept: Effect.succeed({}), keep: () => Effect.void },
};

const { beat, patience, trial, within, longestText } = PAGE_POLICY.live;

/** Ends with the first panel that has something in it. */
const firstPanel = ({ panel }: Running.Running): Effect.Effect<Panel.Panel> =>
  panel.pipe(
    Stream.filter((blocks) => blocks.length > 0),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
  );

const firstTrouble = ({ troubles }: Running.Running) =>
  troubles.pipe(
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
    Effect.flatMap(refuse),
  );

const starting = Effect.fnUntraced(function* (
  source: string,
): Effect.fn.Return<
  Omit<LiveModule, "madeBy">,
  NotAModule | Running.Stopped,
  Scope.Scope
> {
  const asked = yield* Deferred.make<void>();
  const running = yield* Running.make(source, {
    ...{ beat, patience, within, primitives, kept: () => [] },
    // It waits for an answer, so it works up to there.
    ask: () => Effect.andThen(Deferred.succeed(asked, undefined), Effect.never),
  });
  yield* running.start;
  // One with tools need not show anything.
  const begun = running.declaration.tools
    ? Effect.raceFirst(firstPanel(running), running.ready)
    : firstPanel(running);
  yield* Effect.raceFirst(begun, Deferred.await(asked)).pipe(
    Effect.raceFirst(firstTrouble(running)),
    Effect.raceFirst(running.stopped),
  );
  return { source, declaration: running.declaration };
});

/** The module that this code is, once it ran and showed something. */
export const tryModule = (source: string) =>
  source.length > longestText
    ? refuse("The code is too long")
    : Effect.scoped(starting(source)).pipe(
        Effect.timeout(trial),
        Effect.catchTag("TimeoutError", () =>
          refuse("It showed nothing. Call show as the first thing in start."),
        ),
        Effect.catchTag("Stopped", ({ message }) => refuse(message)),
      );
