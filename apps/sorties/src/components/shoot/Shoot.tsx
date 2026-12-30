import type { SortieDetail } from "../../lib/types";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { WaitingNote } from "@shikanime-studio/foundation/waiting-note";
import { useAsOfNow } from "../../hooks/useMoment";
import { usePlan } from "../../hooks/usePlan";
import { isAboutSortie } from "../../lib/changes";
import { outbox } from "../../lib/outbox";
import { SortiePath } from "../navigation/SortiePath";
import { ShootHeader } from "./ShootHeader";
import { ShootParts } from "./ShootParts";

/** A shoot: what it is, what is next, and all that belongs to it. */
export function Shoot({ sortie: read }: { sortie: SortieDetail }) {
  const { plan, isKnown } = usePlan(read.shareToken);
  // Choosing the date in the planner changes the plan before this shoot.
  const sortie = useAsOfNow({
    ...read,
    startsLocal: plan?.startsLocal ?? read.startsLocal,
  });
  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <ShootHeader sortie={sortie} />
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />
        {isKnown ? (
          <ShootParts plan={plan} sortie={sortie} />
        ) : (
          <StudioContentLoading />
        )}
      </PageShell>
    </>
  );
}
