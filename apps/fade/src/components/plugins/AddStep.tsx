import type { ShownModule } from "../../hooks/plugins/useModules";
import { StudioIconButton } from "@shikanime-studio/design";
import { ListPlus } from "lucide-react";
import { useAddStep } from "../../hooks/plugins/useAddStep";
import { useWords } from "../../i18n/messages";

/** Tries a module at once: in a new step of the open photo. */
export function AddStep({
  shown,
  isShort = false,
}: {
  shown: ShownModule;
  /** With its words only for those who rest on it. */
  isShort?: boolean;
}) {
  const t = useWords();
  const { name } = shown;
  const step = useAddStep(shown);
  if (!step) return null;
  const { add, whyNot } = step;
  return (
    <StudioIconButton
      icon={<ListPlus aria-hidden className="h-4 w-4" />}
      isDisabled={whyNot !== undefined}
      isIconOnly={isShort}
      label={t(isShort ? "plugins.addStepWith" : "plugins.addStep", {
        name,
      })}
      onClick={add}
      size="sm"
      variant={isShort ? "ghost" : "secondary"}
      {...(whyNot !== undefined && { tooltip: whyNot })}
    />
  );
}
