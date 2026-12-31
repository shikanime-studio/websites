import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { VenetianMask } from "lucide-react";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";
import { hasMaskAtom, isMaskShownAtom } from "../../lib/edits/edits-atoms";

/** Keeps what the chosen step covers in sight, over the photo. */
export function MaskToggle({ isDisabled }: { isDisabled: boolean }) {
  const t = useWords();
  const tip = useKeyTip();
  const hasMask = useAtomValue(hasMaskAtom);
  const [isShown, setIsShown] = useAtom(isMaskShownAtom);
  return (
    <ToggleButton
      icon={<VenetianMask className="h-4 w-4" />}
      label={t("step.showMask")}
      tooltip={tip("toggleMask", t("step.showMask"))}
      isIconOnly
      size="sm"
      isDisabled={isDisabled || !hasMask}
      isPressed={isShown}
      onPressedChange={setIsShown}
    />
  );
}
