import { useAtomValue } from "@effect/atom-react";
import { EmailOutcomes } from "@shikanime-studio/foundation/sending/email-outcomes";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useEmailLink } from "../../hooks/useEmailLink";
import { transfersAtom } from "../../lib/transfers-atoms";

/** How the emails of a link that was just made went. */
export function LinkEmails({ id }: { id: string }) {
  const rows = getOrElse(useAtomValue(transfersAtom), () => []);
  const email = useEmailLink(id);
  return (
    <EmailOutcomes
      onAgain={async (addresses) => {
        await email(addresses);
      }}
      recipients={rows.find((row) => row.id === id)?.recipients ?? []}
    />
  );
}
