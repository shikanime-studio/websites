import type { CropParams } from "@shikanime-studio/images";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { crop as plugin } from "@shikanime-studio/images";
import * as stylex from "@stylexjs/stylex";
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import {
  Aspects,
  isAspect,
  isCropped,
  pullHandle,
  uncropped,
} from "../../lib/crop/crop";
import {
  aspectAtom,
  cropAtom,
  cropRatioAtom,
  editedSizeAtom,
  turnAtom,
} from "../../lib/crop/crop-atoms";
import {
  activeEditsAtom,
  editActionAtom,
  isCroppingAtom,
} from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { CollapsibleSection } from "../CollapsibleSection";
import { Slider } from "../Slider";

const styles = stylex.create({
  toggle: { flex: "1" },
});

const Turns = [
  [RotateCcw, "left"],
  [RotateCw, "right"],
  [FlipHorizontal2, "horizontally"],
  [FlipVertical2, "vertically"],
] as const;

const SideSliders = [
  ["left", { x: -1, y: 0 }],
  ["top", { x: 0, y: -1 }],
  ["right", { x: 1, y: 0 }],
  ["bottom", { x: 0, y: 1 }],
] as const;

/** Which part of the photo to keep, and which way up. */
export function CropSection() {
  const t = useWords();
  const modules = useModuleWords();
  const active = useAtomValue(activeEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  const [isCropping, setCropping] = useAtom(isCroppingAtom);
  const [aspect, setAspect] = useAtom(aspectAtom);
  const turnPhoto = useAtomSet(turnAtom);
  const crop = useAtomValue(cropAtom);
  const ratio = useAtomValue(cropRatioAtom);
  const size = useAtomValue(editedSizeAtom);
  if (!active) return null;

  const change = (patch: Partial<CropParams>) =>
    dispatch({ _tag: "crop", patch });
  const { angle } = plugin.params;

  return (
    <CollapsibleSection
      title={t("crop")}
      id="sidebarSectionCollapsedCrop"
      icon={toolIcon("crop")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <div className="flex gap-1">
          <Button
            xstyle={styles.toggle}
            label={t(isCropping ? "fade.done" : "crop.photo")}
            size="sm"
            variant={isCropping ? "primary" : "secondary"}
            onClick={() => setCropping(!isCropping)}
          />
          {Turns.map(([Icon, turn]) => (
            <IconButton
              key={turn}
              icon={<Icon className="h-4 w-4" />}
              label={t(`crop.${turn}`)}
              size="sm"
              variant="ghost"
              onClick={() => turnPhoto(turn)}
            />
          ))}
        </div>
        {size && (
          <Text type="label" color="secondary" hasTabularNumbers>
            {`${size.width} × ${size.height}`}
          </Text>
        )}
        {isCropping && (
          <Selector
            label={t("crop.shape")}
            size="sm"
            options={Aspects.map((value) => ({
              value,
              label:
                value === "Free"
                  ? t("crop.free")
                  : value === "Original"
                    ? t("crop.original")
                    : value,
            }))}
            value={aspect}
            onChange={(value) => setAspect(isAspect(value) ? value : "Free")}
          />
        )}
        <Slider
          label={modules.param(plugin, "angle")}
          tool="crop"
          param="angle"
          min={angle!.min}
          max={angle!.max}
          step={angle!.step}
          value={crop.angle}
          onChange={(value) => change({ angle: value })}
          onDoubleClick={() => change({ angle: 0 })}
        />
        {isCropping && (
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
                    change(pullHandle(crop, handle, dx, dy, ratio));
                  }}
                />
              );
            })}
            <Button
              label={t("crop.reset")}
              size="sm"
              variant="ghost"
              isDisabled={!isCropped(crop)}
              onClick={() => {
                setAspect("Free");
                change(uncropped);
              }}
            />
          </>
        )}
      </div>
    </CollapsibleSection>
  );
}
