import type { Exit } from "effect";
import type { Common } from "./failure";
import { useToast } from "@astryxdesign/core/Toast";
import { Effect } from "effect";
import { actionOf, Task } from "./task";
import { useTask } from "./use-task";

/** Runs one change at a time, and says why when it did not work. */
export function useChange() {
  const toast = useToast();
  const { run, task } = useTask({
    onFailed: (why) => toast({ body: why, type: "error" }),
  });
  return {
    /** For the button that asked, which shows how it ended. */
    action: actionOf(task),
    isChanging: Task.$is("Running")(task),
    change: <E>(
      ask: () => Promise<Exit.Exit<unknown, E | Common>>,
      /** The words for each error that only this change has. */
      own: (error: E) => string,
    ): Promise<boolean> => run(Effect.flatten(Effect.promise(ask)), own),
  };
}
