import type {
  SearchableItem,
  SearchSource,
} from "@astryxdesign/core/Typeahead";
import type { PlaceType, Point } from "../../lib/place/place";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { Typeahead, TypeaheadItem } from "@astryxdesign/core/Typeahead";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { flagsAtom } from "../../lib/atoms";
import { GOOGLE_MAPS_KEY } from "../../lib/config";
import { findPlaces, nameOf } from "../../lib/place/ask-places";
import { placeAt, pointOf, typedPlace } from "../../lib/place/place";
import { PlaceMap } from "./PlaceMap";

const SAMPLE = "Parc de Bercy, Paris";
/** Whose names these are, which its licence asks to say. */
const SOURCE = "© OpenStreetMap";

type PlaceItem = SearchableItem<PlaceType>;

const itemOf = (place: PlaceType): PlaceItem => ({
  id: `${place.label}@${String(place.lat)},${String(place.lon)}`,
  label: place.label,
  auxiliaryData: place,
});

/** What OpenStreetMap knows, and last what was typed, which is fine too. */
const places: SearchSource<PlaceItem> = {
  search: async (text) => {
    const typed = typedPlace(text);
    return [...(await findPlaces(text)), ...(typed ? [typed] : [])].map(itemOf);
  },
  bootstrap: () => [],
};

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
  const typedRef = useRef("");
  const lastRef = useRef<PlaceType | null>(value);

  function choose(place: PlaceType | null) {
    typedRef.current = "";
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

  /** What was typed and not picked is a place too, not lost without a word. */
  function keepTyped(event: React.FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    const typed = typedPlace(typedRef.current);
    if (typed && typed.label !== value?.label) choose(typed);
  }

  return (
    <div className="flex flex-col gap-3">
      <div onBlur={keepTyped}>
        <Typeahead
          debounceMs={350}
          description={t("place.hint")}
          isOptional
          label={t("place.label")}
          minQueryLength={3}
          onChange={(item) => {
            choose(item?.auxiliaryData ?? null);
          }}
          onChangeQuery={(text) => {
            typedRef.current = text;
          }}
          placeholder={SAMPLE}
          renderItem={(item) => (
            <TypeaheadItem
              item={item}
              {...(item.auxiliaryData?.lat === null
                ? { description: t("place.asTyped") }
                : {})}
            />
          )}
          searchSource={places}
          value={value && itemOf(value)}
        />
      </div>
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
          className="text-secondary ml-auto text-xs underline"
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

/** Most sorties begin near who plans them. */
function LocateMe({ onFound }: { onFound: (point: Point) => void }) {
  const t = useWords();
  const toast = useToast();
  const [isLocating, setIsLocating] = useState(false);

  function locate() {
    if (!("geolocation" in navigator)) {
      toast({ body: t("place.unsupported"), type: "error" });
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        onFound({ lat: coords.latitude, lng: coords.longitude });
      },
      () => {
        setIsLocating(false);
        toast({ body: t("place.denied"), type: "error" });
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <Button
      isLoading={isLocating}
      label={t(isLocating ? "place.locating" : "place.locate")}
      onClick={locate}
      size="sm"
      variant="secondary"
    />
  );
}
