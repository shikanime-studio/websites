import type { ReactNode } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Someone on the shoot, what they do there, and taking them off it. */
export function PersonRow({
  name,
  isYou = false,
  hint,
  task,
  isDisabled,
  onRemove,
}: {
  readonly name: string;
  readonly isYou?: boolean;
  readonly hint?: string | undefined;
  readonly task: ReactNode;
  readonly isDisabled: boolean;
  /** Left out for who can't be taken off. */
  readonly onRemove?: (() => void) | undefined;
}) {
  const t = useWords();
  return (
    <li className="border-border flex min-h-14 items-center gap-3 border-t py-2 first:border-t-0">
      <Avatar name={name} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <Text maxLines={1} size="sm" weight="medium">
          {isYou ? t("sharing.you", { name }) : name}
        </Text>
        {hint !== undefined && (
          <Text color="secondary" maxLines={1} size="sm">
            {hint}
          </Text>
        )}
      </span>
      {task}
      {onRemove && (
        <StudioIconButton
          icon={<X size={16} />}
          isDisabled={isDisabled}
          label={t("sharing.removePerson", { name })}
          onClick={onRemove}
          size="sm"
          variant="ghost"
        />
      )}
    </li>
  );
}
