import type { FnContext } from "effect/reactivity/Atom";
import { Effect } from "effect";
import { fn } from "effect/reactivity/Atom";
import { settleHandedOver } from "./handed-over";
import { releasesChangedAtom } from "./release-export";

/**
 * Looks what was sent in Transfert since. Answers whether the people of a
 * shared project were left out of it.
 */
export const settleAtom = fn(
  Effect.fnUntraced(
    function* (_: void, { registry }: FnContext) {
      const settled = yield* settleHandedOver;
      // Another page may have done it, and this one shows it then.
      registry.update(releasesChangedAtom, (count) => count + 1);
      return settled.some((told) => told !== "told");
    },
    // Whoever is in front of the page asked for nothing.
    Effect.catch((error) =>
      Effect.as(
        Effect.logWarning("Could not look for links that were made:", error),
        false,
      ),
    ),
  ),
);
