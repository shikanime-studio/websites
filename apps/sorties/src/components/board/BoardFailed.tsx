import type { Cause } from "effect";
import type { CallError } from "../../hooks/useWhy";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { WhyText } from "../page/WhyText";

/** Says that the list could not be read, and reads it again. */
export function BoardFailed({
  cause,
  onRetry,
}: {
  cause: Cause.Cause<CallError>;
  onRetry: () => void;
}) {
  const t = useWords();
  return (
    <Banner
      description={<WhyText cause={cause} />}
      endContent={
        <Button
          label={t("home.retry")}
          onClick={onRetry}
          size="sm"
          variant="secondary"
        />
      }
      status="error"
      title={t("home.errorTitle")}
    />
  );
}
