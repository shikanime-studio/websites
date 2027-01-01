import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomValue } from "@effect/atom-react";
import { usePullOffers } from "../../hooks/photos/usePullOffers";
import { useIsPhone } from "../../hooks/useIsPhone";
import { shownUpToAtom } from "../../lib/edits/edits-atoms";
import { photoToolAtom } from "../../lib/photos/tool-atom";

/** What a drag on the photo changes, over the photo. */
export function PullStrip() {
  const isPhone = useIsPhone();
  const offers = usePullOffers();
  // What is there in its place brings back all edits first.
  const isPartial = useAtomValue(shownUpToAtom) !== null;
  const isPulling = useAtomValue(photoToolAtom) === "pull";
  if (isPartial || !isPulling) return null;
  return isPhone ? <AsList {...offers} /> : <AsStrip {...offers} />;
}

type Offers = ReturnType<typeof usePullOffers>;

/** In a corner, as beside the tools a phone shows little of the photo. */
function AsList(offers: Offers) {
  return (
    <div className="absolute top-2 left-2">
      <Selector {...offers} isLabelHidden size="sm" />
    </div>
  );
}

function AsStrip({ label, value, options, onChange }: Offers) {
  return (
    <div className="absolute top-2 left-1/2 w-max max-w-[calc(100%-1rem)] -translate-x-1/2">
      <SegmentedControl
        {...{ label, value, onChange }}
        size="sm"
        className="h-auto! flex-wrap justify-center"
      >
        {options.map(({ disabled, ...option }) => (
          <SegmentedControlItem
            key={option.value}
            {...option}
            isDisabled={disabled}
          />
        ))}
      </SegmentedControl>
    </div>
  );
}
