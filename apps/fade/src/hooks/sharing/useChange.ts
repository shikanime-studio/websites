import type { MessageKey } from "../../i18n/messages";
import { useToast } from "@astryxdesign/core/Toast";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";

/** What to say for some refusals, by their tag. */
type Refusals = Readonly<Record<string, MessageKey>>;

const tagOf = (error: unknown): string =>
  error instanceof Object && "_tag" in error ? String(error._tag) : "";

/** Runs one change at a time, and says so when it did not work. */
export function useChange() {
  const toast = useToast();
  const t = useWords();
  const [isChanging, setIsChanging] = useState(false);
  const change = async (
    run: () => Promise<Exit.Exit<unknown, unknown>>,
    refusals: Refusals = {},
    otherwise: MessageKey = "sharing.failed",
  ): Promise<boolean> => {
    setIsChanging(true);
    const exit = await run();
    setIsChanging(false);
    if (Exit.isSuccess(exit)) return true;
    const tag = tagOf(Cause.squash(exit.cause));
    const known = Object.hasOwn(refusals, tag) ? refusals[tag] : undefined;
    toast({ body: t(known ?? otherwise), type: "error" });
    return false;
  };
  return { change, isChanging };
}
