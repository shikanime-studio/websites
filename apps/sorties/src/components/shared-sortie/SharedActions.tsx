import type { Plan, SharedSortie } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { AddToCalendar } from "../sortie/AddToCalendar";

/** Below the facts: set the place, add it to a calendar, open the shoot. */
export function SharedActions({
  sortie,
  plan,
  isPlacing,
  onPlace,
}: {
  sortie: SharedSortie;
  plan: Plan | null;
  isPlacing: boolean;
  onPlace: () => void;
}) {
  const t = useWords();
  const standing = plan?.viewer ?? "visitor";
  return (
    <div className="flex flex-wrap gap-2">
      {standing === "owner" && !isPlacing ? (
        <Button
          label={t(sortie.locationName ? "place.change" : "place.add")}
          onClick={onPlace}
          size="sm"
          variant="secondary"
        />
      ) : null}
      <AddToCalendar
        invitees={standing === "owner" && plan ? plan.guests : []}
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
