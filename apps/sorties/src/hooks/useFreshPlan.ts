import type { Plan } from "../lib/types";
import { useAtom } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Effect, Option } from "effect";
import { value } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { freshPlanAtom } from "../lib/atoms";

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
  const [read, load] = useAtom(freshPlanAtom(token), { mode: "promiseExit" });
  const { run, task } = useTask();
  useEffect(() => {
    void load(false);
  }, [load, windowStartsOn, windowDays, durationMinutes]);
  return {
    isReading: Task.$is("Running")(task),
    trouble: Option.match(value(read), {
      onNone: () => null,
      onSome: ({ trouble }) => trouble,
    }),
    readAgain: () =>
      run(
        Effect.promise(() => load(true)),
        nothingOwn,
      ),
  };
}
