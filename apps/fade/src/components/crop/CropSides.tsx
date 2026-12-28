import type { CropParams } from "@shikanime-studio/images";
import { useAtomValue } from "@effect/atom-react";
import { crop as plugin } from "@shikanime-studio/images";
import { useModuleWords } from "../../i18n/module-words";
import { pullHandle } from "../../lib/crop/crop";
import { cropRatioAtom } from "../../lib/crop/crop-atoms";
import { Slider } from "../controls/Slider";

const SideSliders = [
  ["left", { x: -1, y: 0 }],
  ["top", { x: 0, y: -1 }],
  ["right", { x: 1, y: 0 }],
  ["bottom", { x: 0, y: 1 }],
] as const;

/** How much is taken off each side, for who would rather not drag the frame. */
export function CropSides({
  crop,
  onChange,
}: {
  crop: CropParams;
  onChange: (patch: Partial<CropParams>) => void;
}) {
  const modules = useModuleWords();
  const ratio = useAtomValue(cropRatioAtom);
  return (
    <>
      {SideSliders.map(([side, handle]) => {
        const { min, max } = plugin.params[side]!;
        return (
          <Slider
            key={side}
            label={modules.param(plugin, side)}
            min={min}
            max={max}
            step={0.01}
            value={crop[side]}
            onChange={(value) => {
              const by = value - crop[side];
              // Away from its edge: to the right for the left side.
              const [dx, dy] = [-handle.x * by, -handle.y * by];
              onChange(pullHandle(crop, handle, dx, dy, ratio));
            }}
          />
        );
      })}
    </>
  );
}
