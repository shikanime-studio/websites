import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { chooseAtom, tickedFilesAtom } from "../../lib/photos/chosen-atoms";
import { ChosenResult } from "../photos/ChosenResult";
import { RateControls } from "../ratings/RateControls";
import { MoreForChosen } from "./MoreForChosen";

/**
 * What can be done with the ticked photos. Without any, it is not there. On a
 * phone its nine buttons share one row, so they shrink with a narrow screen.
 */
export function ChosenActions() {
  const t = useWords();
  const count = useAtomValue(tickedFilesAtom).length;
  const choose = useAtomSet(chooseAtom);
  if (count === 0) return null;
  return (
    <div
      role="group"
      aria-label={t("chosen")}
      className="bg-surface border-border flex shrink-0 items-center border-t px-2 py-1 max-md:pointer-coarse:[--size-element-sm:min(40px,calc((100vw-3rem)/9))] md:gap-3"
    >
      <StudioIconButton
        icon={<X aria-hidden className="h-4 w-4" />}
        label={t("chosen.clear")}
        onClick={() => choose("none")}
        size="sm"
        variant="ghost"
      />
      <div className="min-w-6 shrink-0 text-center">
        <span className="max-md:sr-only">
          <Text>{t("chosen.count", { count })}</Text>
        </span>
        <span aria-hidden className="tabular-nums md:hidden">
          {count}
        </span>
      </div>
      <RateControls />
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <div className="min-w-0 max-md:sr-only">
          <ChosenResult />
        </div>
        <MoreForChosen />
      </div>
    </div>
  );
}
