import type { Cause } from "effect";
import type { CallError } from "../../hooks/useWhy";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { PageShell } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { SortiePath } from "../navigation/SortiePath";
import { WhyText } from "../page/WhyText";

/** Says why a sortie is not there, and reads it again. */
export function ShootFailed({
  cause,
  onRetry,
}: {
  cause: Cause.Cause<CallError>;
  onRetry: () => void;
}) {
  const t = useWords();
  return (
    <>
      <SortiePath />
      <PageShell>
        <EmptyState
          actions={
            <div className="flex flex-col items-center gap-4">
              <WhyText cause={cause} />
              <Button
                label={t("home.retry")}
                onClick={onRetry}
                variant="secondary"
              />
            </div>
          }
          headingLevel={1}
          title={t("detail.errorTitle")}
        />
      </PageShell>
    </>
  );
}
