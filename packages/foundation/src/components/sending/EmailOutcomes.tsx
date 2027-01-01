import type {
  EmailOutcome,
  Recipient,
} from "@shikanime-studio/transfert-sdk/recipients";
import type { SendingWordKey } from "../../sending/words";
import { Button } from "@astryxdesign/core/Button";
import {
  isAtHandle,
  missedOf,
} from "@shikanime-studio/transfert-sdk/recipients";
import { useSendingWords } from "../../sending/words";

interface EmailOutcomesProps {
  recipients: readonly Recipient[];
  /** Tries again with those who got nothing. */
  onAgain: (addresses: readonly string[]) => Promise<void>;
}

const byEmail = {
  waiting: "emails.outcome.waiting",
  sent: "emails.outcome.sent",
  refused: "emails.outcome.refused",
  nobody: "emails.outcome.refused",
  tooMany: "emails.outcome.tooMany",
  unreachable: "emails.outcome.unreachable",
  unavailable: "emails.outcome.unavailable",
} as const satisfies Record<EmailOutcome, SendingWordKey>;

/** The same for who has a handle, and is told in their notifications. */
const byHandle = {
  ...byEmail,
  sent: "handles.outcome.sent",
  refused: "handles.outcome.refused",
  nobody: "handles.outcome.nobody",
  unavailable: "handles.outcome.unavailable",
} as const satisfies Record<EmailOutcome, SendingWordKey>;

/** Who a link was sent to, and for each why it did not go, if so. */
export function EmailOutcomes({ recipients, onAgain }: EmailOutcomesProps) {
  const t = useSendingWords();
  const missed = missedOf(recipients);
  if (recipients.length === 0) return null;
  return (
    <div className="flex w-full flex-col gap-3">
      <ul
        aria-label={t("emails.list")}
        className="border-border m-0 flex list-none flex-col border-t p-0"
      >
        {recipients.map(({ address, outcome }) => (
          <li
            className="border-border flex flex-col border-b py-2 text-sm"
            key={address}
          >
            <span className="break-all">{address}</span>
            <span
              className={`text-xs ${outcome === "sent" ? "text-secondary" : "text-[color:var(--color-error)]"}`}
            >
              {t((isAtHandle(address) ? byHandle : byEmail)[outcome])}
            </span>
          </li>
        ))}
      </ul>
      {missed.length > 0 ? (
        <>
          <p className="text-secondary m-0 text-sm">{t("emails.otherWay")}</p>
          <Button
            clickAction={() => onAgain(missed.map(({ address }) => address))}
            label={t("emails.again")}
            variant="secondary"
            width="100%"
          />
        </>
      ) : null}
    </div>
  );
}
