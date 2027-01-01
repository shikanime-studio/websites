import type { Finished } from "../../lib/finish/finish-atoms";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { finishAtom } from "../../lib/finish/finish-atoms";

/** What came of finishing a shoot. */
export function FinishResult() {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(finishAtom);
  if (result.waiting) return null;
  const said = ({ of, kept: count, failed }: Finished) => {
    if (count === 0) return t("finish.none");
    return failed > 0
      ? t("finish.doneSome", { count, of, failed })
      : t("finish.done", { count, of });
  };
  return AsyncResult.match(result, {
    onInitial: () => null,
    // Who stopped it knows.
    onFailure: ({ cause }) =>
      Cause.hasInterruptsOnly(cause) ? null : (
        <Text type="supporting">{why(cause, t("finish.failed"))}</Text>
      ),
    onSuccess: ({ value }) =>
      value && <Text type="supporting">{said(value)}</Text>,
  });
}
