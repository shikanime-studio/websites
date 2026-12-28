import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { PageShell } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { SortiePath } from "../navigation/SortiePath";

export function ShootFailed({ onRetry }: { onRetry: () => void }) {
  const t = useWords();
  return (
    <>
      <SortiePath />
      <PageShell>
        <EmptyState
          actions={
            <Button
              label={t("home.retry")}
              onClick={onRetry}
              variant="secondary"
            />
          }
          description={t("detail.notFoundBody")}
          headingLevel={1}
          title={t("detail.errorTitle")}
        />
      </PageShell>
    </>
  );
}
