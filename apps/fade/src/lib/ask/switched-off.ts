import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Answerer } from "./answerer";
import type { Answering } from "./answering";
import { Effect, Stream } from "effect";
import { toStream } from "effect/reactivity/AtomRegistry";
import { answeringAtom } from "../plugins/plugin-atoms";
import { nobody } from "./open-model";
import { answeringOf } from "./own-answering";

/**
 * Ends what is asked as soon as the module of who answers is switched off, also
 * in the middle of an answer. What is off never answers.
 */
export const whileOn =
  (registry: AtomRegistry, answerer: Answerer) =>
  <A, E, R>(asked: Effect.Effect<A, E, R>) => {
    const id = answeringOf(answerer);
    const isOff = (modules: readonly Answering[]) =>
      !modules.some((one) => one.id === id);
    const off = toStream(registry, answeringAtom).pipe(
      Stream.filter(isOff),
      Stream.take(1),
      Stream.runDrain,
      Effect.andThen(Effect.fail(nobody)),
    );
    return Effect.raceFirst(asked, off).pipe(
      // The conversation may be gone first, and that is no reason to tell.
      Effect.catchCause((cause) =>
        isOff(registry.get(answeringAtom))
          ? Effect.fail(nobody)
          : Effect.failCause(cause),
      ),
    );
  };
