import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import type { Planned } from "@shikanime-studio/sorties-sdk/plans";
import { useAtomRefresh } from "@effect/atom-react";
import { PlanSortie } from "@shikanime-studio/foundation/planning/plan-sortie";
import { SortiePlanned } from "@shikanime-studio/foundation/planning/sortie-planned";
import { useState } from "react";
import { SORTIES_SITE } from "../../lib/config";
import { mySortiesAtom } from "../../rpc/client";

/** From a convention to a sortie there, whose link is ready at the end. */
export function PlanWindow({
  convention: { name, slug },
  onClose,
}: {
  convention: ConventionType;
  onClose: () => void;
}) {
  const [planned, setPlanned] = useState<Planned | null>(null);
  const readAgain = useAtomRefresh(mySortiesAtom(slug));
  return planned ? (
    <SortiePlanned onClose={onClose} site={SORTIES_SITE} sortie={planned} />
  ) : (
    <PlanSortie
      about={slug}
      app="Reiya"
      onPlanned={(sortie) => {
        setPlanned(sortie);
        readAgain();
      }}
      title={name}
    />
  );
}
