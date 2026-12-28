import type { Plan } from "../lib/types";
import { useAtomSet } from "@effect/atom-react";
import { useCallback, useEffect, useState } from "react";
import { Client } from "../rpc/client";

/** Has the calendars read when the days change, and again when asked. */
export function useFreshPlan(
  token: string,
  {
    windowStart,
    windowDays,
    durationMinutes,
  }: Pick<Plan, "windowStart" | "windowDays" | "durationMinutes">,
) {
  const refreshPlan = useAtomSet(Client.mutation("refreshPlan"), {
    mode: "promiseExit",
  });
  const [isReading, setIsReading] = useState(false);
  const load = useCallback(
    (force: boolean) =>
      refreshPlan({
        payload: { token, force },
        reactivityKeys: [{ plan: [token] }],
      }),
    [refreshPlan, token],
  );
  useEffect(() => {
    void load(false);
  }, [load, windowStart, windowDays, durationMinutes]);
  return {
    isReading,
    readAgain: async () => {
      setIsReading(true);
      await load(true);
      setIsReading(false);
    },
  };
}
