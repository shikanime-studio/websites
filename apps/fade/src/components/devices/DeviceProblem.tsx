import type { Cause } from "effect";
import type { Failure } from "../../lib/failures";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";

/** Why a device, or the list of them, does not show, and what helps. */
export function DeviceProblem({
  cause,
  onAgain,
  title,
}: {
  readonly cause: Cause.Cause<Failure>;
  readonly onAgain: () => void;
  /** What failed, when it is not plain. */
  readonly title?: string;
}) {
  const t = useWords();
  const why = useWhy()(cause);
  return (
    <Banner
      status="warning"
      title={title ?? why}
      description={title === undefined ? undefined : why}
      endContent={
        <Button
          label={t("fade.tryAgain")}
          onClick={onAgain}
          size="sm"
          variant="secondary"
        />
      }
    />
  );
}
