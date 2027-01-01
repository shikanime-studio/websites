import { RegistryContext, useAtomMount } from "@effect/atom-react";
import { NotConnected } from "@shikanime-studio/sorties-sdk/contract";
import { Effect } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { getResult } from "effect/reactivity/AtomRegistry";
import { use, useMemo, useState } from "react";
import { knownPeopleAtom } from "../lib/atoms";
import { PAGE_POLICY } from "../lib/config";
import { guestSource } from "../lib/people/guest-source";
import { findPeople } from "../rpc/client";

/**
 * Whom the field offers to invite. `isRefused` once people were looked for in
 * Accounts by someone who had not allowed Sorties to.
 */
export function useGuestSource() {
  const registry = use(RegistryContext);
  useAtomMount(knownPeopleAtom);
  const [isRefused, setIsRefused] = useState(false);

  const source = useMemo(() => {
    const onDevice = Effect.sync(() =>
      getOrElse(registry.get(knownPeopleAtom), () => []),
    );
    return guestSource(
      // The copy on the device may miss who joined since.
      getResult(registry, knownPeopleAtom, { suspendOnWaiting: true }).pipe(
        Effect.timeout(PAGE_POLICY.peoplePatience),
        Effect.catch((error) =>
          Effect.andThen(
            Effect.logDebug("The people are those of the device", error),
            onDevice,
          ),
        ),
      ),
      (name) =>
        findPeople(name).pipe(
          Effect.tap(() =>
            Effect.sync(() => {
              setIsRefused(false);
            }),
          ),
          // An address can be typed all the same.
          Effect.catch((error) =>
            Effect.logDebug("Nobody was looked for", error).pipe(
              Effect.andThen(
                Effect.sync(() => {
                  setIsRefused(error instanceof NotConnected);
                  return [];
                }),
              ),
            ),
          ),
        ),
      PAGE_POLICY,
    );
  }, [registry]);

  return {
    source,
    isRefused,
    /** They may have allowed it since. */
    tryAgain: () => {
      setIsRefused(false);
    },
  };
}
