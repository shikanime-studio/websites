import type { Trouble } from "../../lib/troubles/troubles";
import { useAtom } from "@effect/atom-react";
import { StudioIconButton, WarningIcon } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useTroublesIn } from "../../hooks/troubles/useTroublesIn";
import { useWords } from "../../i18n/messages";
import { hiddenTroublesAtom } from "../../lib/troubles/trouble-atoms";
import { TroubleList } from "./TroubleList";

const idsOf = (troubles: readonly Trouble[]) => troubles.map(({ id }) => id);

/**
 * What is wrong with the photos, over the corner of them, so that none moves
 * when it comes. Who hides it keeps a small sign that shows it again.
 */
export function PhotosTrouble() {
  const t = useWords();
  const told = useTroublesIn()("preview").filter((one) => !one.isToldThere);
  const [hidden, hide] = useAtom(hiddenTroublesAtom);
  const isShown = told.some(({ id }) => !hidden.includes(id));
  return (
    // It is always there, as only what changes in it is read out.
    <div
      role="status"
      aria-label={t("problems")}
      className="pointer-events-none flex p-2"
    >
      {told.length > 0 &&
        (isShown ? (
          <div className="bg-surface border-border pointer-events-auto flex max-h-[40svh] w-full max-w-sm items-start gap-1 overflow-y-auto border p-3">
            <div className="min-w-0 flex-1">
              <TroubleList troubles={told} />
            </div>
            <StudioIconButton
              icon={<X aria-hidden className="h-4 w-4" />}
              label={t("problems.hide")}
              onClick={() => hide(idsOf(told))}
              size="sm"
              variant="ghost"
            />
          </div>
        ) : (
          <div className="bg-surface pointer-events-auto rounded-full">
            <StudioIconButton
              icon={<WarningIcon />}
              label={t("problems.show")}
              onClick={() => hide([])}
              size="sm"
              variant="ghost"
            />
          </div>
        ))}
    </div>
  );
}
