import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Eye, EyeOff, Image } from "lucide-react";
import { useStepChanges } from "../../hooks/edits/useStepChanges";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { shownUpToAtom } from "../../lib/edits/edits-atoms";
import { chosenStepAtom } from "../../lib/edits/step-atoms";
import { menuOf } from "../../lib/menu";

interface StepMoreProps {
  /** Leaves the step out of the photo, or puts it back in. */
  readonly onShow?: (visible: boolean) => void;
  readonly visible?: boolean;
  readonly name?: string;
}

/**
 * What can be done with the chosen step, on the step. A small window has no room
 * for its eye beside this, and no mouse that rests on its picture.
 */
export function StepMore({ onShow, visible = true, name = "" }: StepMoreProps) {
  const t = useWords();
  const isSmall = useIsSmall();
  const changes = useStepChanges();
  const { id } = useAtomValue(chosenStepAtom);
  const showUpTo = useAtomSet(shownUpToAtom);
  const looks =
    isSmall && onShow
      ? [
          {
            label: t(visible ? "step.hide" : "step.show", { name }),
            ...{ icon: visible ? EyeOff : Eye, run: () => onShow(!visible) },
          },
          {
            label: t("step.lookUpTo"),
            ...{ icon: Image, run: () => showUpTo(id) },
          },
        ]
      : [];
  return (
    <MoreMenu
      label={t("graph.change")}
      size="sm"
      placement="above"
      alignment="end"
      items={menuOf([...looks, ...changes])}
    />
  );
}
