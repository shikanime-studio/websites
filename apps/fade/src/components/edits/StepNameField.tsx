import { useAtomSet } from "@effect/atom-react";
import { StudioInlineField } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { renamedStepAtom } from "../../lib/edits/step-atoms";

/** Takes another name for a step. */
export function StepNameField({ id, name }: { id: string; name: string }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const rename = useAtomSet(renamedStepAtom);
  return (
    <div className="relative mx-1 flex min-w-0 flex-1 text-sm">
      {/* The step stays as wide as it was with its name. */}
      <span aria-hidden className="invisible max-w-56 truncate">
        {name}
      </span>
      <div className="absolute inset-0 flex items-center">
        <StudioInlineField
          label={t("step.name")}
          value={name}
          onKeep={(wanted) => dispatch({ _tag: "rename", id, name: wanted })}
          onLeave={() => rename(null)}
        />
      </div>
    </div>
  );
}
