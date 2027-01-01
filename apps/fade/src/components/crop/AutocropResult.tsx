import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { autocropAtom } from "../../lib/crop/autocrop-atoms";

/** What came of cropping photos by what is in them. */
export function AutocropResult() {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(autocropAtom);
  if (result.waiting) return null;
  return AsyncResult.match(result, {
    onInitial: () => null,
    // Who stopped it knows.
    onFailure: ({ cause }) =>
      Cause.hasInterruptsOnly(cause) ? null : (
        <Text type="supporting">{why(cause, t("autocrop.failed"))}</Text>
      ),
    onSuccess: ({ value: { cropped, failed } }) => (
      <Text type="supporting">
        {failed > 0
          ? t("autocrop.doneSome", { count: cropped, failed })
          : t("autocrop.done", { count: cropped })}
      </Text>
    ),
  });
}
