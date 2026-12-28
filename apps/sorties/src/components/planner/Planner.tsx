import type { Plan } from "../../lib/types";
import { canPlan } from "../../lib/planner/planner";
import { OpenPlanner } from "./OpenPlanner";
import { StartPlanning } from "./StartPlanning";

/** Finding a date, for those who take part. */
export function Planner({ plan, token }: { plan: Plan; token: string }) {
  if (!canPlan(plan)) return null;
  return plan.windowStart ? (
    <OpenPlanner plan={plan} token={token} windowStart={plan.windowStart} />
  ) : (
    <StartPlanning plan={plan} token={token} />
  );
}
