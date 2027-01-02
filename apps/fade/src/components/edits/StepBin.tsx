import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Trash2 } from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { chosenStepAtom, stepActionAtom } from "../../lib/edits/step-atoms";

/**
 * Removes the chosen step, or an empty branch. The first step always stays. Its
 * room is there on the others too, so that none gets wider once it is chosen.
 */
export function StepBin({ isShown }: { isShown: boolean }) {
  return (
    <span className={isShown ? "flex" : "invisible flex"}>
      <Bin />
    </span>
  );
}

function Bin() {
  const t = useWords();
  const { step } = useEditWords();
  const { name } = useAtomValue(chosenStepAtom);
  const [can, act] = useAtom(stepActionAtom);
  return (
    <StudioIconButton
      icon={<Trash2 className="h-4 w-4" />}
      label={
        name === null
          ? t("graph.removeBranch")
          : t("graph.remove", { name: step(name) })
      }
      size="sm"
      variant="ghost"
      isDisabled={!can.remove}
      onClick={() => act({ _tag: "remove" })}
    />
  );
}
