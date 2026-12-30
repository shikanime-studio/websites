import type { SendFailure } from "../../sending/failures";
import type { SentLink } from "../../sending/files";
import { useState } from "react";
import { useSendingWords } from "../../sending/words";
import { EmailOutcomes } from "./EmailOutcomes";
import { FailureNote } from "./FailureNote";
import { LinkReady } from "./LinkReady";

/** The link, and how its emails went. */
export function LinkSent({
  link: { url, recipients },
  hasPassword,
  onClose,
  onEmail,
}: {
  link: SentLink;
  hasPassword: boolean;
  onClose: () => void;
  /** Answers why nobody was asked, or null. */
  onEmail: (to: readonly string[]) => Promise<SendFailure | null>;
}) {
  const t = useSendingWords();
  const [failure, setFailure] = useState<SendFailure | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <LinkReady
        again={t("sending.close")}
        hasPassword={hasPassword}
        onAgain={onClose}
        url={url}
      />
      <EmailOutcomes
        onAgain={async (to) => setFailure(await onEmail(to))}
        recipients={recipients}
      />
      <FailureNote failure={failure} />
    </div>
  );
}
