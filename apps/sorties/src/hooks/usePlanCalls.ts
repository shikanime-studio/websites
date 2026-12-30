import type { WindowValue } from "../lib/planner/planner";
import type { CallError } from "./useWhy";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { useChange } from "../lib/outbox";
import { Client } from "../rpc/client";
import { useWhy } from "./useWhy";

const SAID_OF_EVENT = {
  none: "plan.done",
  written: "plan.doneEvent",
  failed: "plan.doneNoEvent",
} as const;

/** Calls the server, and shows what went wrong. */
export function usePlanCalls(token: string) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const perform = useChange();
  const chooseDate = useAtomSet(Client.mutation("chooseDate"), {
    mode: "promiseExit",
  });
  const settle = async <A>(
    call: Promise<Exit.Exit<A, CallError>>,
  ): Promise<A | null> => {
    setIsBusy(true);
    const exit = await call;
    setIsBusy(false);
    if (Exit.isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return null;
    }
    // The page around has the date too, from its loader.
    await router.invalidate();
    return exit.value;
  };
  return {
    isBusy,
    saveWindow: (window: WindowValue) =>
      settle(perform({ _tag: "setWindow", token, ...window })),
    /** Whether the date was set. */
    choose: async (startsAt: number, writeEvent: boolean) => {
      const answer = await settle(
        chooseDate({
          payload: { token, startsAt, writeEvent },
          reactivityKeys: [{ plan: [token] }, "sorties"],
        }),
      );
      if (!answer) return false;
      toast({
        body: t(SAID_OF_EVENT[answer.event]),
        type: answer.event === "failed" ? "error" : "info",
      });
      if (answer.leftEvent) toast({ body: t("plan.leftEvent"), type: "info" });
      return true;
    },
  };
}
