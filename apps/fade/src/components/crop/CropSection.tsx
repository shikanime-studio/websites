import type { CropParams } from "@shikanime-studio/images";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { crop as plugin } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { isCropped, uncropped } from "../../lib/crop/crop";
import {
  aspectAtom,
  cropAtom,
  editedSizeAtom,
} from "../../lib/crop/crop-atoms";
import {
  activeEditsAtom,
  editActionAtom,
  isCroppingAtom,
} from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { Slider } from "../controls/Slider";
import { CropButtons } from "./CropButtons";
import { CropShape } from "./CropShape";
import { CropSides } from "./CropSides";

/** Which part of the photo to keep, and which way up. */
export function CropSection() {
  const t = useWords();
  const modules = useModuleWords();
  const active = useAtomValue(activeEditsAtom);
  const dispatch = useAtomSet(editActionAtom);
  const isCropping = useAtomValue(isCroppingAtom);
  const setAspect = useAtomSet(aspectAtom);
  const crop = useAtomValue(cropAtom);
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
        <CropButtons />
        {size && (
          <Text type="label" color="secondary" hasTabularNumbers>
            {`${size.width} × ${size.height}`}
          </Text>
        )}
        {isCropping && <CropShape />}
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
            <CropSides crop={crop} onChange={change} />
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
