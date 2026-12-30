import type { PlaceShown } from "../../lib/sortie/sortie";
import { useWords } from "../../i18n/messages";
import { mapLinkUrl, whereabouts } from "../../lib/sortie/sortie";

/** The name of a place, which opens it on the map. */
export function PlaceLink({ sortie }: { sortie: PlaceShown }) {
  const t = useWords();
  const found = whereabouts(sortie);
  if (!found) return t("detail.locationTbd");
  return (
    <a
      className="underline"
      href={mapLinkUrl(found)}
      rel="noopener noreferrer"
      target="_blank"
      title={t("detail.openMaps")}
    >
      {sortie.locationName || sortie.locationAddress || found}
    </a>
  );
}
