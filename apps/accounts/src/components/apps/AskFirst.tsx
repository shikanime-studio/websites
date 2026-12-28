import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useWords } from "../../i18n/messages";

interface AskFirstProps {
  isOpen: boolean;
  title: string;
  description: string;
  action: string;
  isWorking: boolean;
  onCancel: () => void;
  onAction: () => void;
}

/** Asks before what people of an app would notice. */
export function AskFirst({
  isOpen,
  title,
  description,
  action,
  isWorking,
  onCancel,
  onAction,
}: AskFirstProps) {
  const t = useWords();
  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={onCancel}
      title={title}
      description={description}
      actionLabel={action}
      cancelLabel={t("cancel")}
      isActionLoading={isWorking}
      onAction={onAction}
    />
  );
}
