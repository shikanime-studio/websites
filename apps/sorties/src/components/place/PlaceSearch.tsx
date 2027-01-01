import type {
  SearchableItem,
  SearchSource,
} from "@astryxdesign/core/Typeahead";
import type { PlaceType } from "../../lib/place/place";
import { Typeahead, TypeaheadItem } from "@astryxdesign/core/Typeahead";
import { Duration } from "effect";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { findPlaces } from "../../lib/place/ask-places";
import { typedPlace } from "../../lib/place/place";

const SAMPLE = "Parc de Bercy, Paris";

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

/** Finds a place by its name, and keeps one that nobody knows as typed. */
export function PlaceSearch({
  value,
  onChange,
}: {
  value: PlaceType | null;
  onChange: (place: PlaceType | null) => void;
}) {
  const t = useWords();
  const typedRef = useRef("");

  /** What was typed and not picked is a place too, not lost without a word. */
  function keepTyped(event: React.FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    const typed = typedPlace(typedRef.current);
    typedRef.current = "";
    if (typed && typed.label !== value?.label) onChange(typed);
  }

  return (
    <div onBlur={keepTyped}>
      <Typeahead
        debounceMs={Duration.toMillis(PAGE_POLICY.placePause)}
        isOptional
        label={t("place.label")}
        minQueryLength={PAGE_POLICY.placeLetters}
        onChange={(item) => {
          typedRef.current = "";
          onChange(item?.auxiliaryData ?? null);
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
  );
}
