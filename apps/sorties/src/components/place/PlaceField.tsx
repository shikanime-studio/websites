import type {
  PlaceType,
  Point,
} from "@shikanime-studio/foundation/places/place";
import { Button } from "@astryxdesign/core/Button";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { nameOf } from "@shikanime-studio/foundation/places/ask";
import { placeAt, pointOf } from "@shikanime-studio/foundation/places/place";
import { useRef, useState } from "react";
import { useHasMap } from "../../hooks/useHasMap";
import { useWords } from "../../i18n/messages";
import { LocateMe } from "./LocateMe";
import { PlaceMap } from "./PlaceMap";
import { PlaceSearch } from "./PlaceSearch";

/** Whose names these are, which its licence asks to say. */
const SOURCE = "© OpenStreetMap";

interface PlaceFieldProps {
  value: PlaceType | null;
  onChange: (place: PlaceType | null) => void;
}

/** Chooses a place, or a position whose name is looked up. */
function useChoosing({ value, onChange }: PlaceFieldProps) {
  const lastRef = useRef<PlaceType | null>(value);
  const choose = (place: PlaceType | null) => {
    lastRef.current = place;
    onChange(place);
  };
  /** The position counts at once. Its name follows, if it is still wanted. */
  const chooseAt = (point: Point) => {
    const place = placeAt(point);
    choose(place);
    void nameOf(point).then((named) => {
      if (named && lastRef.current === place) choose(named);
    });
  };
  return { choose, chooseAt };
}

/** Where it happens: a name to look for, or a tap on the map. */
export function PlaceField(props: PlaceFieldProps) {
  const { value } = props;
  const t = useWords();
  const hasMap = useHasMap();
  // Google learns of someone only once they ask for its map.
  const [isMapOpen, setIsMapOpen] = useState(false);
  const { choose, chooseAt } = useChoosing(props);
  return (
    <div className="flex flex-col gap-3">
      <PlaceSearch onChange={choose} value={value} />
      {isMapOpen ? <PlaceMap onPick={chooseAt} point={pointOf(value)} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        {hasMap && !isMapOpen ? (
          <Button
            label={t("place.openMap")}
            onClick={() => {
              setIsMapOpen(true);
            }}
            size="sm"
            variant="secondary"
          />
        ) : (
          <LocateMe onFound={chooseAt} />
        )}
        <StudioLeavingLink
          className="text-secondary ml-auto flex min-h-10 items-center text-xs underline"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
        >
          {SOURCE}
        </StudioLeavingLink>
      </div>
    </div>
  );
}
