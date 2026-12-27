import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FolderOpen } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** In place of the photos, while the browser wants to ask before it reads. */
export function ReopenFolder({
  name,
  reopen,
}: {
  name: string;
  reopen: () => Promise<void>;
}) {
  const t = useWords();
  return (
    <EmptyState
      title={t("reopen.title", { name })}
      description={t("reopen.why")}
      icon={<FolderOpen className="h-16 w-16 opacity-30" />}
      actions={
        <Button
          label={t("reopen")}
          onClick={() => {
            void reopen();
          }}
          variant="primary"
        />
      }
    />
  );
}
