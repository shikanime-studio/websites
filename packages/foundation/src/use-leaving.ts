import type { Effect } from "effect";
import type { Common } from "./failure";
import { useToast } from "@astryxdesign/core/Toast";
import { Task } from "./task";
import { useTask } from "./use-task";

/**
 * Asks for something that leads to the page of another site, such as a sign-in,
 * and says why when it did not work.
 */
export function useLeaving() {
  const toast = useToast();
  const { run, task } = useTask({
    onFailed: (why) => toast({ body: why, type: "error" }),
  });
  return {
    // Once it is done, the browser is on its way there.
    isLeaving: Task.$is("Running")(task) || Task.$is("Done")(task),
    leave: <E>(
      ask: Effect.Effect<unknown, E | Common>,
      /** The words for each error that only this has. */
      own: (error: E) => string,
    ) => run(ask, own),
  };
}
