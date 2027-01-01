import type { ListedAction } from "@shikanime-studio/effects/listed";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useInstallAction } from "../../hooks/actions/useInstallAction";
import { useWords } from "../../i18n/messages";

interface AllowActionProps {
  listed: ListedAction;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

/** Adds an action, once someone lets it change their edits. */
export function AllowAction({
  listed,
  isOpen,
  onOpenChange,
}: AllowActionProps) {
  const t = useWords();
  const { install, isInstalling } = useInstallAction();
  return (
    <AlertDialog
      actionLabel={t("actions.allow")}
      actionVariant="primary"
      description={t("actions.allowWhy")}
      isActionLoading={isInstalling}
      isOpen={isOpen}
      onAction={async () => {
        await install(listed);
        onOpenChange(false);
      }}
      onOpenChange={onOpenChange}
      title={t("actions.allowTitle", { name: listed.name })}
    />
  );
}
