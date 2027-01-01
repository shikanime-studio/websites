import type {
  SearchableItem,
  SearchSource,
} from "@astryxdesign/core/Typeahead";
import type { Point } from "@shikanime-studio/foundation/places/place";
import { Typeahead } from "@astryxdesign/core/Typeahead";
import { findPlaces } from "@shikanime-studio/foundation/places/ask";
import { pointOf } from "@shikanime-studio/foundation/places/place";
import { Duration } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { textOfPin } from "../../lib/details/place-text";

type FoundPlace = SearchableItem<Point>;

/** What OpenStreetMap knows, each with its position. */
const places: SearchSource<FoundPlace> = {
  search: async (text) =>
    (await findPlaces(text)).flatMap((place) => {
      const point = pointOf(place);
      if (!point) return [];
      const { label } = place;
      return [
        { id: `${label}@${textOfPin(point)}`, label, auxiliaryData: point },
      ];
    }),
  bootstrap: () => [],
};

/** Finds where a photo was taken by the name of the place. */
export function PlaceFinder({ onFound }: { onFound: (text: string) => void }) {
  const t = useWords();
  const [found, setFound] = useState<FoundPlace | null>(null);
  const { rest, fewest } = PAGE_POLICY.map;
  return (
    <Typeahead
      debounceMs={Duration.toMillis(rest)}
      label={t("details.findPlace")}
      isLabelHidden
      minQueryLength={fewest}
      placeholder={t("details.findPlace")}
      searchSource={places}
      value={found}
      onChange={(item) => {
        setFound(item);
        if (item?.auxiliaryData) onFound(textOfPin(item.auxiliaryData));
      }}
    />
  );
}
