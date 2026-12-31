import type { ListedAction } from "@shikanime-studio/effects/listed";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { installActionAtom } from "../../lib/actions/own-actions";

/** Adds an action, or its next version, and says so when that fails. */
export function useInstallAction() {
  const t = useWords();
  const toast = useToast();
  const [{ waiting: isInstalling }, install] = useAtom(installActionAtom, {
    mode: "promiseExit",
  });
  return {
    isInstalling,
    install: async (listed: ListedAction) => {
      const exit = await install(listed);
      if (Exit.isFailure(exit)) {
        const { name } = listed;
        toast({ body: t("actions.notAdded", { name }), type: "error" });
      }
    },
  };
}
