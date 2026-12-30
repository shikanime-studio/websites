import type { MouseEvent } from "react";
import { StudioIconButton } from "@shikanime-studio/design";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Only for a pointer: a finger swipes, and would press what it can't see. */
const side =
  "absolute top-1/2 z-20 hidden -translate-y-1/2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-fine:block";

/** Goes to the picture before and after, and leaves the card closed. */
export function CardArrows({ onStep }: { onStep: (step: 1 | -1) => void }) {
  const t = useWords();
  const stepBy = (step: 1 | -1) => (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onStep(step);
  };
  return (
    <>
      <div className={`${side} right-2`}>
        <StudioIconButton
          variant="secondary"
          label={t("card.next")}
          icon={<ChevronRight className="h-4 w-4" />}
          onClick={stepBy(1)}
        />
      </div>
      <div className={`${side} left-2`}>
        <StudioIconButton
          variant="secondary"
          label={t("card.previous")}
          icon={<ChevronLeft className="h-4 w-4" />}
          onClick={stepBy(-1)}
        />
      </div>
    </>
  );
}
