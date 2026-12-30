import type { Common } from "@shikanime-studio/foundation/failure";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { CONNECTION_TOAST } from "@shikanime-studio/foundation/toast-ids";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Option } from "effect";
import { initial, isFailure, value } from "effect/reactivity/AsyncResult";
import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

const never = () => () => {};
const waiting = initial<never, never>(true);

/**
 * Reads the cards of an atom. When they could not be read again, the older ones
 * stay, and a toast says why. Without any, `CardsFailed` says so in their place.
 */
export function useCardResult<A>(
  atom: Atom<AsyncResult<readonly A[], Common>>,
): AsyncResult<readonly A[], Common> {
  const result = useAtomValue(atom);
  const toast = useToast();
  const failure = useFailure();
  const tell = useEffectEvent((failed: AsyncResult<readonly A[], Common>) => {
    if (!isFailure(failed) || Option.isNone(value(failed))) return;
    toast({
      body: failure(failed.cause, nothingOwn),
      type: "error",
      uniqueID: CONNECTION_TOAST,
    });
  });
  useEffect(() => tell(result), [result]);
  // The cards may be here before all of the page is alive, and it still has to
  // match what the server made of it.
  const isAlive = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return isAlive ? result : waiting;
}
