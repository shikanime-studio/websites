import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** Under a switch for the sync. It keeps its place, so that nothing moves. */
export function SyncProgress({ children }: { children: string | null }) {
  const t = useWords();
  return (
    <div className="min-h-5" role="status" aria-label={t("sync.progress")}>
      <Text type="supporting">{children}</Text>
    </div>
  );
}
