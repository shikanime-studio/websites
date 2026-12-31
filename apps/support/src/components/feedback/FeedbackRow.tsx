import type { FeedbackItemType } from "@shikanime-studio/support-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { useChange } from "../../hooks/useChange";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { FeedbackKeys, markFeedbackAtom } from "../../rpc/client";

/** Opens an email to who wrote, about the app that they wrote about. */
const answerTo = (email: string, subject: string) =>
  `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}`;

/** What one person wrote, with the ways to answer it and to be done with it. */
export function FeedbackRow({ item }: { item: FeedbackItemType }) {
  const t = useWords();
  const language = useLanguage();
  const refusal = useRefusal();
  const mark = useAtomSet(markFeedbackAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const { id, message, replyEmail, sentAt, state } = item;
  const app = subjectOf(item.app);
  const next = state === "open" ? "done" : "open";
  const day = new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(sentAt);

  return (
    <li className="flex flex-col gap-3 px-4 py-4">
      <Text size="sm" color="secondary">
        {[app, replyEmail ?? t("inbox.unknown"), day].join(" · ")}
      </Text>
      <p className="m-0 break-words whitespace-pre-wrap">{message}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          isLoading={isChanging}
          label={t(`inbox.mark.${next}`)}
          onClick={() =>
            void change(
              () =>
                mark({
                  payload: { id, state: next },
                  reactivityKeys: FeedbackKeys,
                }),
              refusal,
            )
          }
          size="sm"
          variant="secondary"
        />
        <Button
          label={t("inbox.answer")}
          size="sm"
          variant="ghost"
          {...(replyEmail === null
            ? { isDisabled: true, tooltip: t("inbox.noAnswer") }
            : { href: answerTo(replyEmail, t("inbox.subject", { app })) })}
        />
      </div>
    </li>
  );
}
