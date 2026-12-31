import type { Offer } from "./offers";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Effect } from "effect";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { useEffect, useState } from "react";
import { installWayAtom, memoryAtom } from "./install-atoms";
import { dayHere, isInvited, visit } from "./memory";
import { ask } from "./offers";

/** Remembers the answer, so that nobody is invited twice. */
function useSettle() {
  const setMemory = useAtomSet(memoryAtom);
  return () => setMemory({ _tag: "Settled" });
}

/** Opens the window of the browser that installs the app. */
export function useAskToInstall() {
  const settle = useSettle();
  return (offer: Offer) =>
    Effect.runPromise(
      ask(offer).pipe(
        Effect.tap(() => Effect.sync(settle)),
        // The browser shows its own window, or nothing. Then its menu is left.
        Effect.ignore({ log: true }),
      ),
    );
}

/** Whether to invite someone now, and how they say no. */
export function useInvitation() {
  const way = useAtomValue(installWayAtom);
  const result = useAtomValue(memoryAtom);
  const setMemory = useAtomSet(memoryAtom);
  const settle = useSettle();
  const [today] = useState(() => dayHere(new Date()));
  const memory = isSuccess(result) ? result.value : undefined;

  useEffect(() => {
    if (memory === undefined) return;
    const next =
      way._tag === "Installed"
        ? ({ _tag: "Settled" } as const)
        : visit(memory, today);
    if (next._tag !== memory._tag) setMemory(next);
  }, [memory, setMemory, today, way]);

  return {
    way,
    isInvited: memory !== undefined && isInvited(memory, today),
    decline: settle,
  };
}
