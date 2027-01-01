import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { useWords } from "../../i18n/messages";
import { turnAtom } from "../../lib/crop/crop-atoms";

/** What turns the photo, and what mirrors it. */
const Turns = [
  [RotateCcw, "left"],
  [RotateCw, "right"],
  [FlipHorizontal2, "horizontally"],
  [FlipVertical2, "vertically"],
] as const;

/** Turns and mirrors the photo, at once. */
export function CropTurns() {
  const t = useWords();
  const turnPhoto = useAtomSet(turnAtom);
  return (
    <div className="flex gap-1">
      {Turns.map(([Icon, turn]) => (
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
  );
}
