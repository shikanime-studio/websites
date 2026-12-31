import type { ColorRange, Mask } from "@shikanime-studio/images";
import type { Layer } from "../../lib/edits/edit-graph";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { GlobalLayerId } from "../../lib/edits/edits";
import { editActionAtom, isMaskShownAtom } from "../../lib/edits/edits-atoms";
import { MaskControls } from "../masks/MaskControls";
import { RangeControls } from "../masks/RangeControls";
import { AreaChoice } from "./AreaChoice";
import { OpacitySlider } from "./OpacitySlider";

/** How strongly a step works, and where. */
export function LayerControls({ layer }: { layer: Layer }) {
  const dispatch = useAtomSet(editActionAtom);
  const t = useWords();
  const [isShown, setIsShown] = useAtom(isMaskShownAtom);
  const { id, mask, opacity, range } = layer;
  const change = (patch: {
    opacity?: number;
    mask?: Mask;
    range?: ColorRange | null;
  }) => dispatch({ _tag: "patchLayer", id, patch });
  return (
    <>
      <OpacitySlider
        value={opacity}
        onChange={(value) => change({ opacity: value })}
      />
      <AreaChoice />
      {(mask.kind !== "all" || range) && (
        <Switch
          label={t("step.showMask")}
          value={isShown}
          onChange={setIsShown}
        />
      )}
      <MaskControls mask={mask} onChange={(value) => change({ mask: value })} />
      {id !== GlobalLayerId && (
        <RangeControls
          range={range}
          onChange={(value) => change({ range: value })}
        />
      )}
    </>
  );
}
