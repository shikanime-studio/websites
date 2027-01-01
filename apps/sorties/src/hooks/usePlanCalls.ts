import type { WindowValue } from "../lib/planner/planner";
import type { CallError } from "./useWhy";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { useWords } from "../i18n/messages";
import { useChange } from "../lib/outbox";
import { Client } from "../rpc/client";
import { useSettle } from "./useSettle";

const SAID_OF_EVENT = {
  none: "plan.done",
  written: "plan.doneEvent",
  failed: "plan.doneNoEvent",
} as const;

/** Changes the days and the date, and shows what went wrong. */
export function usePlanCalls(token: string) {
  const t = useWords();
  const toast = useToast();
  const router = useRouter();
  const { isBusy, settle } = useSettle();
  const perform = useChange();
  const chooseDate = useAtomSet(Client.mutation("chooseDate"), {
    mode: "promiseExit",
  });
  const settled = async <A>(
    call: Promise<Exit.Exit<A, CallError>>,
  ): Promise<A | null> => {
    const exit = await settle(call);
    if (Exit.isFailure(exit)) return null;
    // The page around has the date too, from its loader.
    await router.invalidate();
    return exit.value;
  };
  return {
    isBusy,
    saveWindow: (window: WindowValue) =>
      settled(perform({ _tag: "setWindow", token, ...window })),
    /** Whether the date was set. */
    choose: async (startsAt: number, writeEvent: boolean) => {
      const answer = await settled(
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
