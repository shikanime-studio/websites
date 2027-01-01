import type { Common } from "@shikanime-studio/foundation/failure";
import type { SortieFailure } from "../../lib/sorties/failures";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Allow } from "@shikanime-studio/foundation/access/allow";
import { PlanSortie } from "@shikanime-studio/foundation/planning/plan-sortie";
import { Cause } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useSortieFailure } from "../../hooks/sortie/useSortieFailure";
import { useWords } from "../../i18n/messages";
import { sortiesAtom, sortiesPermission } from "../../lib/sorties/sorties";
import { ChooseSortie } from "./ChooseSortie";

/** The sorties of someone, or what it takes to see them. */
export function SortieWindow({ count }: { count: number }) {
  const sorties = useAtomValue(sortiesAtom);
  const again = useAtomRefresh(sortiesAtom);
  if (isSuccess(sorties)) {
    return sorties.value.length === 0 ? (
      <NoSortie onPlanned={again} />
    ) : (
      <ChooseSortie count={count} sorties={sorties.value} />
    );
  }
  return isFailure(sorties) ? (
    <NotListed cause={sorties.cause} onAgain={again} />
  ) : (
    <Skeleton height={180} />
  );
}

/** The first one is planned here, and is then the one to send to. */
function NoSortie({ onPlanned }: { onPlanned: () => void }) {
  const t = useWords();
  return (
    <div className="flex flex-col gap-4">
      <Text>{t("sortie.none")}</Text>
      <PlanSortie app="Fade" onPlanned={onPlanned} />
    </div>
  );
}

const needsPermission = (cause: Cause.Cause<SortieFailure | Common>) =>
  cause.reasons.some(
    (reason) =>
      Cause.isFailReason(reason) &&
      (reason.error._tag === "NotAllowed" ||
        reason.error._tag === "NotSignedIn"),
  );

function NotListed({
  cause,
  onAgain,
}: {
  cause: Cause.Cause<SortieFailure | Common>;
  onAgain: () => void;
}) {
  const t = useWords();
  const why = useSortieFailure();
  return (
    <div className="flex flex-col items-start gap-4">
      {needsPermission(cause) ? (
        <>
          <Text>{t("sortie.notAllowed")}</Text>
          <Allow permission={sortiesPermission} onAllowed={onAgain} />
        </>
      ) : (
        <>
          <Text role="alert">{why(cause)}</Text>
          <Button
            label={t("sortie.again")}
            onClick={onAgain}
            variant="secondary"
          />
        </>
      )}
    </div>
  );
}
