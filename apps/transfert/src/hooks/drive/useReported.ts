import { useToast } from "@astryxdesign/core/Toast";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { messageOf } from "../../lib/drive/drive-message";

/** Runs a change, and says so when it did not work. */
export function useReported() {
  const toast = useToast();
  const t = useWords();
  const language = useLanguage();
  return async (change: Promise<Exit.Exit<unknown, unknown>>) => {
    const exit = await change;
    if (Exit.isSuccess(exit)) return true;
    const message = messageOf(Cause.squash(exit.cause), language);
    toast({ body: t(...message), type: "error" });
    return false;
  };
}
