import type { Place } from "@shikanime-studio/images";
import { Button } from "@astryxdesign/core/Button";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { MAP_OPTIONS } from "../../lib/config";
import { mapOf } from "../../lib/details/place-text";

interface MapKeyProps {
  place: Place | null;
  isOpen: boolean;
  onToggle: () => void;
}

/** Opens the map, which Google hears of only then. Without a key, a link. */
export function MapKey({ place, isOpen, onToggle }: MapKeyProps) {
  const label = useWords()("details.map");
  if (MAP_OPTIONS.key !== "") {
    return (
      <Button
        aria-expanded={isOpen}
        label={label}
        size="sm"
        variant="ghost"
        onClick={onToggle}
      />
    );
  }
  return (
    place && (
      <span className="text-sm">
        <StudioLeavingLink href={mapOf(place)} target="_blank">
          {label}
        </StudioLeavingLink>
      </span>
    )
  );
}
