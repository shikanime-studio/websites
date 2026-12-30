import type { MenuAction } from "../../lib/menu";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  ArrowLeft,
  ArrowRight,
  PencilLine,
  Split as SplitIcon,
  Trash2,
} from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import {
  chosenStepAtom,
  renamedStepAtom,
  stepActionAtom,
} from "../../lib/edits/step-atoms";

/** What can be done with the chosen step itself. */
export function useStepChanges(): readonly MenuAction[] {
  const t = useWords();
  const words = useEditWords();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const { id: chosen, name } = useAtomValue(chosenStepAtom);
  const [can, act] = useAtom(stepActionAtom);
  const rename = useAtomSet(renamedStepAtom);
  return [
    {
      ...{ label: t("graph.split"), icon: SplitIcon, isDisabled: !can.split },
      run: () => act({ _tag: "split" }),
    },
    {
      ...{
        label: t("graph.earlier"),
        icon: ArrowLeft,
        isDisabled: !can.earlier,
      },
      run: () => act({ _tag: "earlier" }),
    },
    {
      ...{ label: t("graph.later"), icon: ArrowRight, isDisabled: !can.later },
      run: () => act({ _tag: "later" }),
    },
    {
      ...{ label: t("graph.rename"), icon: PencilLine },
      isDisabled: isLoading || name === null,
      run: () => rename(chosen),
    },
    {
      label:
        name === null
          ? t("graph.removeBranch")
          : t("graph.remove", { name: words.step(name) }),
      ...{ icon: Trash2, isDisabled: !can.remove },
      run: () => act({ _tag: "remove" }),
    },
  ];
}
