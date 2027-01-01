import type { FnContext } from "effect/reactivity/Atom";
import { Effect } from "effect";
import { fn } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { addLiveAtom, idOf, liveModulesAtom } from "./live-modules";
import { NotAModule, tryModule } from "./live-trial";

const { longestText } = PAGE_POLICY.live;

const textOf = (file: File) =>
  file.size > longestText
    ? Effect.fail(new NotAModule({ message: "The file is too large" }))
    : Effect.mapError(
        Effect.tryPromise(() => file.text()),
        () => new NotAModule({ message: "The file could not be read" }),
      );

/**
 * Adds the module of a file, and answers with its id. It is the next version of
 * one that was added with the same id.
 */
export const openLiveAtom = fn(
  Effect.fnUntraced(function* (file: File, { registry }: FnContext) {
    const live = yield* tryModule(yield* textOf(file));
    // The list is read from the browser before it is added to.
    registry.get(liveModulesAtom);
    registry.set(addLiveAtom, live);
    return idOf(live);
  }),
);
