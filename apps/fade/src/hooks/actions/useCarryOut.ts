import type { Planned } from "../../lib/actions/run-action";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { carryOutAtom } from "../../lib/actions/run-action";

/** Changes the photos as an action asks, and says so where that fails. */
export function useCarryOut(name: string) {
  const t = useWords();
  const toast = useToast();
  const [{ waiting: isChanging }, start] = useAtom(carryOutAtom, {
    mode: "promiseExit",
  });
  const say = (body: string) => toast({ body, type: "error" });
  return {
    isChanging,
    carryOut: async (planned: readonly Planned[]) => {
      const exit = await start(planned);
      if (Exit.isSuccess(exit)) {
        const { failed: count } = exit.value;
        if (count > 0) say(t("actions.notOnAll", { name, count }));
      } else if (!Cause.hasInterruptsOnly(exit.cause)) {
        say(t("actions.failed", { name }));
      }
    },
  };
}
