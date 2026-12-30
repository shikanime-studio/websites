import type { ReactNode } from "react";
import type { useScopeHint } from "../../hooks/masks/useScopeHint";
import { StudioIconButton } from "@shikanime-studio/design";
import { Eye, EyeOff } from "lucide-react";
import { useWords } from "../../i18n/messages";

export interface Choice {
  readonly isSelected: boolean;
  readonly onChoose: () => void;
}

export interface StepChoice extends Choice {
  readonly onShow: (visible: boolean) => void;
  /** Handlers that show on the photo where it works. */
  readonly hint?: ReturnType<typeof useScopeHint>;
}

/** A step to choose, with an eye to leave it out of the picture. */
export function StepNode({
  label,
  name,
  visible,
  isSelected,
  onChoose,
  onShow,
  hint,
  children,
}: StepChoice & {
  label: string;
  name: string;
  visible: boolean;
  children: ReactNode;
}) {
  const t = useWords();
  const EyeIcon = visible ? Eye : EyeOff;
  return (
    <div
      className={`bg-card flex h-full items-center border ${
        isSelected ? "border-accent-bg" : "border-border"
      } ${visible ? "" : "opacity-50"}`}
    >
      <button
        type="button"
        aria-label={label}
        aria-pressed={isSelected}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 text-primary px-2 text-left text-sm"
        onClick={onChoose}
        {...hint}
      >
        {children}
      </button>
      <StudioIconButton
        icon={<EyeIcon className="h-4 w-4" />}
        label={t(visible ? "step.hide" : "step.show", { name })}
        size="sm"
        variant="ghost"
        onClick={() => onShow(!visible)}
      />
    </div>
  );
}
