import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import { turnAtom } from "../../lib/crop/crop-atoms";
import { isCroppingAtom } from "../../lib/edits/edits-atoms";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";

const styles = stylex.create({
  toggle: { flex: "1 1 auto" },
});

/** What turns the photo, and what mirrors it. */
const Turns = [
  [
    [RotateCcw, "left"],
    [RotateCw, "right"],
  ],
  [
    [FlipHorizontal2, "horizontally"],
    [FlipVertical2, "vertically"],
  ],
] as const;

/**
 * Puts the frame on the photo and takes it off, and turns the photo. The crop is
 * an edit like any other: it is on the photo at once, with nothing to confirm.
 */
export function CropButtons() {
  const t = useWords();
  const isCropping = useAtomValue(isCroppingAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const turnPhoto = useAtomSet(turnAtom);
  return (
    <div className="flex flex-wrap gap-1">
      <Button
        xstyle={styles.toggle}
        label={t("crop.photo")}
        aria-pressed={isCropping}
        size="sm"
        variant={isCropping ? "primary" : "secondary"}
        onClick={() => holdFrameTool(isCropping ? null : "crop")}
      />
      <div className="flex gap-3">
        {Turns.map((pair) => (
          <div key={pair[0][1]} className="flex gap-1">
            {pair.map(([Icon, turn]) => (
              <StudioIconButton
                key={turn}
                icon={<Icon className="h-4 w-4" />}
                label={t(`crop.${turn}`)}
                size="sm"
                variant="ghost"
                onClick={() => turnPhoto(turn)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
