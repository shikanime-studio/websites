import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";

/** Says that the list could not be read, and reads it again. */
export function BoardFailed({ onRetry }: { onRetry: () => void }) {
  const t = useWords();
  return (
    <Banner
      description={t("home.errorBody")}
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
