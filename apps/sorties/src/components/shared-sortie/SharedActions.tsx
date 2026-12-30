import type { Plan, SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { PlaceButton } from "../place/PlaceButton";
import { AddToCalendar } from "../sortie/AddToCalendar";

/** Below the facts: set the place, add it to a calendar, open the shoot. */
export function SharedActions({
  sortie,
  plan,
}: {
  sortie: SharedSortie;
  plan: Plan | null;
}) {
  const t = useWords();
  const standing = plan?.viewer ?? "visitor";
  return (
    <div className="flex flex-wrap gap-2">
      {standing === "owner" ? <PlaceButton sortie={sortie} /> : null}
      <AddToCalendar
        guests={standing === "owner" && plan ? plan.guests : []}
        sortie={sortie}
      />
      {sortie.kind === "shoot" && standing !== "visitor" ? (
        <Button
          href={`/sorties/${String(sortie.id)}`}
          label={t("sortie.open")}
          size="sm"
          variant="secondary"
        />
      ) : null}
    </div>
  );
}
