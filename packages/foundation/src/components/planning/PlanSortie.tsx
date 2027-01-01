import type { Planned } from "@shikanime-studio/sorties-sdk/plans";
import type { Cause } from "effect";
import type { Common } from "../../failure";
import type { PlanningFailure } from "../../planning/words";
import { StudioBlockLoading } from "@shikanime-studio/design";
import { mayPlanAtom, planningPermission } from "../../planning/planning";
import { failureKey, usePlanningWords } from "../../planning/words";
import { useFailure } from "../../use-failure";
import { NotReached } from "../access/NotReached";
import { Loaded } from "../loading/Loaded";
import { PlanForm } from "./PlanForm";

export interface PlanSortieProps {
  /** The name of the app, which asks for the permission. */
  readonly app: string;
  /** What the sortie is called at first. */
  readonly title?: string;
  /** What it is about, by its key in the app. */
  readonly about?: string | null;
  readonly onPlanned: (sortie: Planned) => void;
}

/** Plans a sortie right here, or says what it takes. */
export function PlanSortie({ app, ...form }: PlanSortieProps) {
  const t = usePlanningWords();
  const failure = useFailure();
  const own = ({ _tag }: PlanningFailure) => t(failureKey[_tag], { app });
  const why = (cause: Cause.Cause<PlanningFailure | Common>) =>
    failure(cause, own);
  return (
    <Loaded
      atom={mayPlanAtom}
      failed={(unread) => (
        <NotReached
          ask={t("planning.notAllowed", { app })}
          own={own}
          permission={planningPermission}
          unread={unread}
        />
      )}
      waiting={<StudioBlockLoading height={120} />}
    >
      {() => <PlanForm {...form} why={why} />}
    </Loaded>
  );
}
