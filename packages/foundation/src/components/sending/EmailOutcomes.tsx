import type { Recipient } from "@shikanime-studio/transfert-sdk/recipients";
import { Button } from "@astryxdesign/core/Button";
import { missedOf } from "@shikanime-studio/transfert-sdk/recipients";
import { useSendingWords } from "../../sending/words";

interface EmailOutcomesProps {
  recipients: readonly Recipient[];
  /** Tries again with those who got nothing. */
  onAgain: (addresses: readonly string[]) => Promise<void>;
}

/** Who a link was emailed to, and for each why it did not go, if so. */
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
        {recipients.map(({ email, outcome }) => (
          <li
            className="border-border flex flex-col border-b py-2 text-sm"
            key={email}
          >
            <span className="break-all">{email}</span>
            <span
              className={`text-xs ${outcome === "sent" ? "text-secondary" : "text-[color:var(--color-error)]"}`}
            >
              {t(`emails.outcome.${outcome}`)}
            </span>
          </li>
        ))}
      </ul>
      {missed.length > 0 ? (
        <>
          <p className="text-secondary m-0 text-sm">{t("emails.otherWay")}</p>
          <Button
            clickAction={() => onAgain(missed.map(({ email }) => email))}
            label={t("emails.again")}
            variant="secondary"
            width="100%"
          />
        </>
      ) : null}
    </div>
  );
}
