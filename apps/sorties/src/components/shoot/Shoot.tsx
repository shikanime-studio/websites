import type { SortieDetail } from "../../lib/types";
import { WaitingNote } from "@shikanime-studio/app/waiting-note";
import { PageShell, StudioLoading } from "@shikanime-studio/design";
import { usePlan } from "../../hooks/usePlan";
import { isAboutSortie } from "../../lib/changes";
import { outbox } from "../../lib/outbox";
import { SortiePath } from "../navigation/SortiePath";
import { ShootHeader } from "./ShootHeader";
import { ShootParts } from "./ShootParts";

/** A shoot: what it is, what is next, and the rest folded away below. */
export function Shoot({ sortie }: { sortie: SortieDetail }) {
  const { plan, isKnown } = usePlan(sortie.shareToken);
  return (
    <>
      <SortiePath current={sortie.title} />
      <PageShell>
        <ShootHeader sortie={sortie} />
        <WaitingNote
          isAbout={(change) => isAboutSortie(change, sortie)}
          outbox={outbox}
        />
        {isKnown ? null : <StudioLoading />}
        <ShootParts plan={plan} sortie={sortie} />
      </PageShell>
    </>
  );
}
