import { Tooltip } from "@astryxdesign/core/Tooltip";
import { CircleCheck } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Beside the name of an artist whom Reiya knows. */
export function VerifiedMark() {
  const t = useWords();
  const words = t("filter.verified");
  return (
    <Tooltip content={words}>
      <span aria-label={words} className="shrink-0" role="img">
        <CircleCheck aria-hidden className="text-accent h-3.5 w-3.5" />
      </span>
    </Tooltip>
  );
}
