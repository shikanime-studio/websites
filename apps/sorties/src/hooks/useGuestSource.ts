import { RegistryContext, useAtomMount } from "@effect/atom-react";
import { Effect, Result } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { getResult } from "effect/reactivity/AtomRegistry";
import { use, useMemo, useState } from "react";
import { knownPeopleAtom } from "../lib/atoms";
import { guestSource } from "../lib/people/guest-source";
import { findPeople } from "../rpc/client";
import { NotConnected } from "../rpc/contract";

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
        Effect.timeout("2 seconds"),
        Effect.catch(() => onDevice),
      ),
      (name) =>
        Effect.tryPromise(() => findPeople(name)).pipe(
          Effect.map((found) => {
            setIsRefused(
              Result.isFailure(found) && found.failure instanceof NotConnected,
            );
            return Result.getOrElse(found, () => []);
          }),
          // Without a connection.
          Effect.orElseSucceed(() => []),
        ),
    );
  }, [registry]);

  return { source, isRefused };
}
