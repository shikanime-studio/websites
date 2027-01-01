import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  cropAtom,
  cropByHandAtom,
  editedSizeAtom,
} from "../../lib/crop/crop-atoms";
import { holdCropAtom } from "../../lib/crop/hold-crop";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { MoreSliders } from "../edits/MoreSliders";
import { CropShape } from "./CropShape";
import { CropSides } from "./CropSides";
import { CropTurns } from "./CropTurns";
import { Finding } from "./Finding";
import { FramingChoice } from "./FramingChoice";
import { Straighten } from "./Straighten";

/**
 * Which part of the photo to keep, and which way up. Whoever touches any of it
 * sees the frame on the photo, so there is nothing to start or to confirm.
 */
export function CropSection() {
  const t = useWords();
  const active = useAtomValue(activeEditsAtom);
  const change = useAtomSet(cropByHandAtom);
  const hold = useAtomSet(holdCropAtom);
  const crop = useAtomValue(cropAtom);
  const size = useAtomValue(editedSizeAtom);
  if (!active) return null;

  return (
    <CollapsibleSection
      title={t("crop")}
      id="sidebarSectionCollapsedCrop"
      icon={toolIcon("crop")}
    >
      <div
        className="flex flex-col gap-3 max-md:portrait:gap-4"
        onPointerDownCapture={() => hold()}
        onKeyDownCapture={() => hold()}
      >
        <div className="flex items-center justify-between">
          <CropTurns />
          {size && (
            <Text type="label" color="secondary" hasTabularNumbers>
              {`${size.width} × ${size.height}`}
            </Text>
          )}
        </div>
        <div className="grid grid-cols-[3fr_2fr] gap-3">
          <FramingChoice />
          <CropShape />
        </div>
        <Finding />
        <Straighten
          value={crop.angle}
          onChange={(angle) => change({ angle })}
        />
        <MoreSliders wanted="none">
          <CropSides crop={crop} onChange={change} />
        </MoreSliders>
      </div>
    </CollapsibleSection>
  );
}
