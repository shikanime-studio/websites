import type { Point } from "@shikanime-studio/foundation/places/place";
import { PlaceMap as StudioPlaceMap } from "@shikanime-studio/foundation/places/map";
import { useWords } from "../../i18n/messages";
import { MAP_OPTIONS } from "../../lib/config";

interface PlaceMapProps {
  point: Point | null;
  onPick: (point: Point) => void;
}

/** The map of a sortie's place. A tap puts the pin somewhere else. */
export function PlaceMap({ point, onPick }: PlaceMapProps) {
  const t = useWords();
  return (
    <div className="border-border overflow-hidden border">
      <StudioPlaceMap
        label={t("place.map")}
        missing={t("place.noMap")}
        onPick={onPick}
        options={MAP_OPTIONS}
        point={point}
      />
      <p className="text-secondary px-3 py-2 text-xs">{t("place.tapMap")}</p>
    </div>
  );
}
