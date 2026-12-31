import type { Common } from "./failure";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause, Effect, Exit } from "effect";
import { fn, Reset } from "effect/reactivity/Atom";
import { useState } from "react";
import { Task, taskOf } from "./task";
import { useFailure } from "./use-failure";

/** Does what it is set to, one thing at a time. */
const taskAtom = () => fn((task: Effect.Effect<void, string>) => task);

interface TaskOptions {
  /** Is told what went wrong as well, for words that show elsewhere. */
  readonly onFailed?: (why: string) => void;
}

/**
 * Does something that someone asked for, and knows how far it is. Each part of
 * a page has its own, so that only the button that was pressed waits.
 */
export function useTask({ onFailed }: TaskOptions = {}) {
  const failure = useFailure();
  const [ownAtom] = useState(taskAtom);
  const task = taskOf(useAtomValue(ownAtom));
  const start = useAtomSet(ownAtom, { mode: "promiseExit" });
  const reset = useAtomSet(ownAtom);
  return {
    task,
    /** Answers whether it was done. */
    run: async <E>(
      work: Effect.Effect<unknown, E | Common>,
      /** The words for each error that only this has. */
      own: (error: E) => string,
    ): Promise<boolean> => {
      const told = Effect.catchCause(work, (cause) => {
        // It was stopped, and there is nothing to tell.
        if (Cause.hasInterruptsOnly(cause)) return Effect.interrupt;
        const why = failure(cause, own);
        onFailed?.(why);
        return Effect.fail(why);
      });
      return Exit.isSuccess(await start(Effect.asVoid(told)));
    },
    /** Says nothing of the last one any more. One that goes on is not stopped. */
    forget: () => {
      if (!Task.$is("Running")(task)) reset(Reset);
    },
  };
}
