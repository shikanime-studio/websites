import type { PlaceType, Point } from "../../lib/place/place";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { flagsAtom } from "../../lib/atoms";
import { GOOGLE_MAPS_KEY } from "../../lib/config";
import { nameOf } from "../../lib/place/ask-places";
import { placeAt, pointOf } from "../../lib/place/place";
import { LocateMe } from "./LocateMe";
import { PlaceMap } from "./PlaceMap";
import { PlaceSearch } from "./PlaceSearch";

/** Whose names these are, which its licence asks to say. */
const SOURCE = "© OpenStreetMap";

/** Where it happens: a name to look for, or a tap on the map. */
export function PlaceField({
  value,
  onChange,
}: {
  value: PlaceType | null;
  onChange: (place: PlaceType | null) => void;
}) {
  const t = useWords();
  const flags = getOrElse(useAtomValue(flagsAtom), () => null);
  // eslint-disable-next-line dot-notation -- index signature access required by TS4111
  const hasMap = GOOGLE_MAPS_KEY !== "" && (flags?.["placePin"] ?? true);
  // Google learns of someone only once they ask for its map.
  const [isMapOpen, setIsMapOpen] = useState(false);
  const lastRef = useRef<PlaceType | null>(value);

  function choose(place: PlaceType | null) {
    lastRef.current = place;
    onChange(place);
  }

  /** The position counts at once. Its name follows, if it is still wanted. */
  function chooseAt(point: Point) {
    const place = placeAt(point);
    choose(place);
    void nameOf(point).then((named) => {
      if (named && lastRef.current === place) choose(named);
    });
  }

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
        <a
          className="text-secondary ml-auto flex min-h-10 items-center text-xs underline"
          href="https://www.openstreetmap.org/copyright"
          rel="noopener noreferrer"
          target="_blank"
        >
          {SOURCE}
        </a>
      </div>
    </div>
  );
}
