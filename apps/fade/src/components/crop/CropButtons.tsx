import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtom, useAtomSet } from "@effect/atom-react";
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

const styles = stylex.create({
  toggle: { flex: "1" },
});

const Turns = [
  [RotateCcw, "left"],
  [RotateCw, "right"],
  [FlipHorizontal2, "horizontally"],
  [FlipVertical2, "vertically"],
] as const;

/** Opens the crop, and turns the photo with or without it. */
export function CropButtons() {
  const t = useWords();
  const [isCropping, setCropping] = useAtom(isCroppingAtom);
  const turnPhoto = useAtomSet(turnAtom);
  return (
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
  );
}
