import type { Planned } from "@shikanime-studio/sorties-sdk/plans";
import type { Cause } from "effect";
import type { Common } from "../../failure";
import type { PlanningFailure } from "../../planning/words";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Cause as Causes } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { mayPlanAtom, planningPermission } from "../../planning/planning";
import { failureKey, usePlanningWords } from "../../planning/words";
import { useFailure } from "../../use-failure";
import { Allow } from "../access/Allow";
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

type PlanningCause = Cause.Cause<PlanningFailure | Common>;

/** Plans a sortie right here, or says what it takes. */
export function PlanSortie({ app, ...form }: PlanSortieProps) {
  const t = usePlanningWords();
  const failure = useFailure();
  const may = useAtomValue(mayPlanAtom);
  const again = useAtomRefresh(mayPlanAtom);
  const why = (cause: PlanningCause) =>
    failure(cause, ({ _tag }: PlanningFailure) => t(failureKey[_tag], { app }));
  if (isSuccess(may)) return <PlanForm {...form} why={why} />;
  return isFailure(may) ? (
    <NotYet app={app} cause={may.cause} onAgain={again} why={why} />
  ) : (
    <Skeleton height={120} />
  );
}

const needsPermission = (cause: PlanningCause) =>
  cause.reasons.some(
    (reason) =>
      Causes.isFailReason(reason) &&
      (reason.error._tag === "NotAllowed" ||
        reason.error._tag === "NotSignedIn"),
  );

function NotYet({
  app,
  cause,
  onAgain,
  why,
}: {
  app: string;
  cause: PlanningCause;
  onAgain: () => void;
  why: (cause: PlanningCause) => string;
}) {
  const t = usePlanningWords();
  return (
    <div className="flex flex-col items-start gap-4">
      {needsPermission(cause) ? (
        <>
          <Text>{t("planning.notAllowed", { app })}</Text>
          <Allow onAllowed={onAgain} permission={planningPermission} />
        </>
      ) : (
        <>
          <Text role="alert">{why(cause)}</Text>
          <Button
            label={t("planning.again")}
            onClick={onAgain}
            variant="secondary"
          />
        </>
      )}
    </div>
  );
}
