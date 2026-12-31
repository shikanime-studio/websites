import type { FeedbackStateType } from "@shikanime-studio/support-sdk/contract";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { match } from "effect/reactivity/AsyncResult";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { feedbackAtom } from "../../rpc/client";
import { FeedbackRow } from "./FeedbackRow";

/** What people wrote, that is still to read or that is done. */
export function FeedbackList({ state }: { state: FeedbackStateType }) {
  const t = useWords();
  const refusal = useRefusal();
  return match(useAtomValue(feedbackAtom(state)), {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => <FailureText cause={cause} own={refusal} />,
    onSuccess: ({ value }) =>
      value.length === 0 ? (
        <Text size="sm" color="secondary">
          {t(`inbox.none.${state}`)}
        </Text>
      ) : (
        <Card padding={0}>
          <ul className="divide-border divide-y">
            {value.map((item) => (
              <FeedbackRow item={item} key={item.id} />
            ))}
          </ul>
        </Card>
      ),
  });
}
