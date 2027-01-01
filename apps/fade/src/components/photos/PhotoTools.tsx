import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type { PhotoTool } from "../../lib/photos/tool-atom";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  Bandage,
  Brush,
  Hand,
  MousePointer2,
  Pipette,
  Spline,
  Target,
} from "lucide-react";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";
import {
  editToolAtom,
  photoToolAtom,
  takenToolAtom,
} from "../../lib/photos/tool-atom";

interface Look {
  readonly icon: LucideIcon;
  readonly label: MessageKey;
}

/** What a click or a drag on the photo does. */
const looks: Readonly<Record<"select" | PhotoTool, Look>> = {
  select: { icon: MousePointer2, label: "tool.select" },
  hand: { icon: Hand, label: "tool.hand" },
  pull: { icon: Target, label: "pull" },
  heal: { icon: Bandage, label: "retouch.heal" },
  reshape: { icon: Spline, label: "tool.shape" },
  pick: { icon: Pipette, label: "tool.pick" },
  paint: { icon: Brush, label: "tool.paint" },
};

interface ToolButtonProps extends Look {
  shortcut: ShortcutId;
  isDisabled: boolean;
  isPressed: boolean;
  onPress: () => void;
}

function ToolButton({
  icon: Icon,
  label,
  shortcut,
  onPress,
  ...state
}: ToolButtonProps) {
  const t = useWords();
  const tip = useKeyTip();
  return (
    <ToggleButton
      {...state}
      icon={<Icon className="h-4 w-4" />}
      isIconOnly
      label={t(label)}
      tooltip={tip(shortcut, t(label))}
      size="sm"
      onPressedChange={onPress}
    />
  );
}

/** Grades by a drag on the photo. A phone has it beside the color tools. */
export function PullToggle({ isDisabled }: { isDisabled: boolean }) {
  const take = useAtomSet(takenToolAtom);
  const isPulling = useAtomValue(photoToolAtom) === "pull";
  return (
    <ToolButton
      {...looks.pull}
      shortcut="takePull"
      isDisabled={isDisabled}
      isPressed={isPulling}
      onPress={() => take(isPulling ? null : "pull")}
    />
  );
}

/** Selects on the photo or works on it, or else only moves it. */
export function PhotoTools({ isDisabled }: { isDisabled: boolean }) {
  const take = useAtomSet(takenToolAtom);
  const now = useAtomValue(photoToolAtom);
  const tool = useAtomValue(editToolAtom);
  return (
    <>
      <ToolButton
        {...looks[tool ?? "select"]}
        shortcut="takeTool"
        isDisabled={isDisabled}
        isPressed={now === tool}
        onPress={() => take(null)}
      />
      <ToolButton
        {...looks.hand}
        shortcut="takeHand"
        isDisabled={isDisabled}
        isPressed={now === "hand"}
        onPress={() => take("hand")}
      />
      <PullToggle isDisabled={isDisabled} />
    </>
  );
}
