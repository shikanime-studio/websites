import { EmptyState } from "@astryxdesign/core/EmptyState";
import { PageShell } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** A page that the role of whoever came does not open. */
export function ClosedPage() {
  const t = useWords();
  return (
    <PageShell>
      <EmptyState title={t("role.closed")} description={t("role.closedHint")} />
    </PageShell>
  );
}
