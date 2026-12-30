import type { ReactNode } from "react";
import type { useScopeHint } from "../../hooks/masks/useScopeHint";
import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Eye, EyeOff } from "lucide-react";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { renamedStepAtom } from "../../lib/edits/step-atoms";
import { StepMore } from "./StepMore";
import { StepNameField } from "./StepNameField";
import { StepPreview } from "./StepPreview";

export interface Choice {
  readonly isSelected: boolean;
  readonly onChoose: () => void;
}

export interface StepChoice extends Choice {
  readonly onShow: (visible: boolean) => void;
  /** Handlers that show on the photo where it works. */
  readonly hint?: ReturnType<typeof useScopeHint>;
}

/**
 * A step to choose, with the photo as it is by then, and an eye to leave it out
 * of the picture. A double click on it is to give it another name.
 */
export function StepNode({
  id,
  label,
  name,
  visible,
  isSelected,
  onChoose,
  onShow,
  hint,
  mark,
  children,
}: StepChoice & {
  id: string;
  label: string;
  name: string;
  visible: boolean;
  /** In the corner of its preview. */
  mark?: ReactNode;
  children: ReactNode;
}) {
  const t = useWords();
  const isSmall = useIsSmall();
  const [renamed, rename] = useAtom(renamedStepAtom);
  const EyeIcon = visible ? Eye : EyeOff;
  return (
    <div
      className={`bg-card flex h-full items-center border ${
        isSelected ? "border-accent-bg" : "border-border"
      } ${visible ? "" : "opacity-50"}`}
    >
      {renamed === id ? (
        <>
          <StepPreview id={id}>{mark}</StepPreview>
          <StepNameField id={id} name={name} />
        </>
      ) : (
        <button
          type="button"
          aria-label={label}
          aria-pressed={isSelected}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 text-primary text-left text-sm"
          title={name}
          onClick={onChoose}
          {...hint}
          onDoubleClick={() => rename(id)}
        >
          <StepPreview id={id}>{mark}</StepPreview>
          {children}
        </button>
      )}
      {!(isSmall && isSelected) && (
        <StudioIconButton
          icon={<EyeIcon className="h-4 w-4" />}
          label={t(visible ? "step.hide" : "step.show", { name })}
          size="sm"
          variant="ghost"
          onClick={() => onShow(!visible)}
        />
      )}
      {isSelected && <StepMore name={name} visible={visible} onShow={onShow} />}
    </div>
  );
}
