import type { ListedAction } from "@shikanime-studio/effects/listed";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useInstallAction } from "../../hooks/actions/useInstallAction";
import { useWords } from "../../i18n/messages";

interface AddActionProps {
  listed: ListedAction;
  isMain: boolean;
}

/** Adds an action, once someone lets it change their edits. */
export function AddAction({ listed, isMain }: AddActionProps) {
  const t = useWords();
  const { name } = listed;
  const { install, isInstalling } = useInstallAction();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        icon={<Plus className="h-4 w-4" />}
        label={t("plugins.add", { name })}
        size="sm"
        variant={isMain ? "primary" : "secondary"}
        onClick={() => setIsAsking(true)}
      >
        {t("plugins.addShort")}
      </Button>
      <AlertDialog
        actionLabel={t("actions.allow")}
        actionVariant="primary"
        description={t("actions.allowWhy")}
        isActionLoading={isInstalling}
        isOpen={isAsking}
        onAction={async () => {
          await install(listed);
          setIsAsking(false);
        }}
        onOpenChange={setIsAsking}
        title={t("actions.allowTitle", { name })}
      />
    </>
  );
}
