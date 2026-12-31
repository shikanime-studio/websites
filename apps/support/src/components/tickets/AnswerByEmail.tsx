import type { TicketType } from "@shikanime-studio/support-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { useWords } from "../../i18n/messages";

/** Opens an email to who wrote, about the app that they wrote about. */
const answerTo = (email: string, subject: string) =>
  `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}`;

/** The way to answer who has no account, from one's own mail. */
export function AnswerByEmail({ ticket }: { ticket: TicketType }) {
  const t = useWords();
  const { app, reach } = ticket;
  return (
    <div>
      <Button
        label={t("answer.email")}
        variant="primary"
        {...(reach._tag === "Email"
          ? {
              href: answerTo(
                reach.email,
                t("answer.subject", { app: subjectOf(app) }),
              ),
            }
          : { isDisabled: true, tooltip: t("answer.nowhere") })}
      />
    </div>
  );
}
