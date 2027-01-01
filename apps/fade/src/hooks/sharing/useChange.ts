import type { Exit } from "effect";
import type { MessageKey } from "../../i18n/messages";
import { useToast } from "@astryxdesign/core/Toast";
import { actionOf, Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Cause, Effect } from "effect";
import { useWords } from "../../i18n/messages";

/** What to say for some refusals, by their tag. */
type Refusals = Readonly<Record<string, MessageKey>>;

const tagOf = (error: unknown): string =>
  error instanceof Object && "_tag" in error ? String(error._tag) : "";

/** Runs one change at a time, and says so when it did not work. */
export function useChange() {
  const toast = useToast();
  const t = useWords();
  const { run, task } = useTask({
    onFailed: (why) => toast({ body: why, type: "error" }),
  });
  const change = (
    ask: () => Promise<Exit.Exit<unknown, unknown>>,
    refusals: Refusals = {},
    otherwise: MessageKey = "sharing.failed",
  ): Promise<boolean> =>
    run(
      Effect.flatten(Effect.promise(ask)).pipe(
        Effect.catchCause((cause) => Effect.fail(tagOf(Cause.squash(cause)))),
      ),
      (tag) => {
        const known = Object.hasOwn(refusals, tag) ? refusals[tag] : undefined;
        return t(known ?? otherwise);
      },
    );
  return {
    action: actionOf(task),
    change,
    isChanging: Task.$is("Running")(task),
  };
}
