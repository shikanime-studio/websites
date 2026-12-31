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
} from "lucide-react";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";
import {
  editToolAtom,
  isHandTakenAtom,
  photoToolAtom,
} from "../../lib/photos/tool-atom";

interface Look {
  readonly icon: LucideIcon;
  readonly label: MessageKey;
}

/** What a click or a drag on the photo does. */
const looks: Readonly<Record<"select" | PhotoTool, Look>> = {
  select: { icon: MousePointer2, label: "tool.select" },
  hand: { icon: Hand, label: "tool.hand" },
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

/** Selects on the photo or works on it, or else only moves it. */
export function PhotoTools({ isDisabled }: { isDisabled: boolean }) {
  const take = useAtomSet(isHandTakenAtom);
  const hasHand = useAtomValue(photoToolAtom) === "hand";
  const tool = useAtomValue(editToolAtom);
  return (
    <>
      <ToolButton
        {...looks[tool ?? "select"]}
        shortcut="takeTool"
        isDisabled={isDisabled}
        isPressed={!hasHand}
        onPress={() => take(false)}
      />
      <ToolButton
        {...looks.hand}
        shortcut="takeHand"
        isDisabled={isDisabled}
        isPressed={hasHand}
        onPress={() => take(true)}
      />
    </>
  );
}
