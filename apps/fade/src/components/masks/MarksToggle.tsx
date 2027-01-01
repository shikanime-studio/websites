import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { Shapes } from "lucide-react";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";
import { areMarksShownAtom } from "../../lib/edits/edits-atoms";
import { hasMarksAtom } from "../../lib/masks/shape-atoms";

/** Puts away all that is drawn over the photo, and brings it back. */
export function MarksToggle({ isDisabled }: { isDisabled: boolean }) {
  const t = useWords();
  const tip = useKeyTip();
  const hasMarks = useAtomValue(hasMarksAtom);
  const [areShown, setAreShown] = useAtom(areMarksShownAtom);
  return (
    <ToggleButton
      icon={<Shapes className="h-4 w-4" />}
      label={t("step.showMarks")}
      tooltip={tip("toggleMarks", t("step.showMarks"))}
      isIconOnly
      size="sm"
      // What was put away can always come back.
      isDisabled={isDisabled || (areShown && !hasMarks)}
      isPressed={areShown}
      onPressedChange={setAreShown}
    />
  );
}
