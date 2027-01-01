import type { Place } from "@shikanime-studio/images";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { PlaceMap } from "@shikanime-studio/foundation/places/map";
import { useWords } from "../../i18n/messages";
import { MAP_OPTIONS } from "../../lib/config";
import { mapOf, pinOf, textOfPin } from "../../lib/details/place-text";
import { PlaceFinder } from "./PlaceFinder";

/** Names are the same in every language. The licence asks for the first. */
const Names = { source: "© OpenStreetMap", map: "Google Maps" };

interface PlaceOnMapProps {
  place: Place | null;
  /** Takes the place as it is typed. */
  onPick: (text: string) => void;
}

/** Google's map of where a photo was taken, and a search of places. */
export function PlaceOnMap({ place, onPick }: PlaceOnMapProps) {
  const t = useWords();
  return (
    <div
      aria-label={t("details.map")}
      className="flex flex-col gap-2"
      role="group"
    >
      <PlaceFinder onFound={onPick} />
      <PlaceMap
        className="h-52"
        label={t("details.mapOfPlace")}
        missing={t("details.noMap")}
        options={MAP_OPTIONS}
        point={place && pinOf(place)}
        onPick={(point) => onPick(textOfPin(point))}
      />
      <div className="text-secondary flex min-h-6 flex-wrap justify-between gap-x-3 text-xs">
        <StudioLeavingLink
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
        >
          {Names.source}
        </StudioLeavingLink>
        {place && (
          <StudioLeavingLink href={mapOf(place)} target="_blank">
            {Names.map}
          </StudioLeavingLink>
        )}
      </div>
    </div>
  );
}
