import type { ColorRange, Mask } from "@shikanime-studio/images";
import type { Layer } from "../../lib/edits/edit-graph";
import { useAtomSet } from "@effect/atom-react";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { MaskControls } from "../masks/MaskControls";
import { RangeSettings } from "../masks/RangeSettings";
import { AreaChoice } from "./AreaChoice";
import { OpacitySlider } from "./OpacitySlider";

/** How strongly a step works, and where. */
export function LayerControls({ layer }: { layer: Layer }) {
  const dispatch = useAtomSet(editActionAtom);
  const { id, mask, opacity, range } = layer;
  const change = (patch: {
    opacity?: number;
    mask?: Mask;
    range?: ColorRange | null;
  }) => dispatch({ _tag: "patchLayer", id, patch });
  return (
    <>
      {/* Beside each other, or below where their words have no room for that. */}
      <div className="flex flex-wrap items-start gap-x-2.5 gap-y-3">
        <div className="grow-[3]">
          <AreaChoice />
        </div>
        <div className="grow-[2] basis-24 whitespace-nowrap">
          <OpacitySlider
            value={opacity}
            onChange={(value) => change({ opacity: value })}
          />
        </div>
      </div>
      <MaskControls mask={mask} onChange={(value) => change({ mask: value })} />
      {range && (
        <RangeSettings
          range={range}
          onChange={(value) => change({ range: value })}
        />
      )}
    </>
  );
}
