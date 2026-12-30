import type { CalendarTroubleType } from "@shikanime-studio/sorties-sdk/contract";
import type { Plan } from "../lib/types";
import { useAtomSet } from "@effect/atom-react";
import { Exit } from "effect";
import { useCallback, useEffect, useState } from "react";
import { Client } from "../rpc/client";

/**
 * Has the calendars read when the days change, and again when asked. Says what
 * is wrong with the calendar of who is looking, if anything is.
 */
export function useFreshPlan(
  token: string,
  {
    windowStartsOn,
    windowDays,
    durationMinutes,
  }: Pick<Plan, "windowStartsOn" | "windowDays" | "durationMinutes">,
) {
  const refreshPlan = useAtomSet(Client.mutation("refreshPlan"), {
    mode: "promiseExit",
  });
  const [isReading, setIsReading] = useState(false);
  const [trouble, setTrouble] = useState<CalendarTroubleType | null>(null);
  const load = useCallback(
    (force: boolean) =>
      refreshPlan({
        payload: { token, force },
        reactivityKeys: [{ plan: [token] }],
      }).then((exit) => {
        if (Exit.isSuccess(exit)) setTrouble(exit.value.trouble);
      }),
    [refreshPlan, token],
  );
  useEffect(() => {
    void load(false);
  }, [load, windowStartsOn, windowDays, durationMinutes]);
  return {
    isReading,
    trouble,
    readAgain: async () => {
      setIsReading(true);
      await load(true);
      setIsReading(false);
    },
  };
}
