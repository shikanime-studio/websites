import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { useWords } from "../../i18n/messages";
import { ownTicketsAtom } from "../../rpc/client";
import { TicketList } from "./TicketList";

/** What who is there wrote to the studio, or the way in to see it. */
export function OwnTickets() {
  const t = useWords();
  const user = useStudioUser();
  return (
    <section aria-labelledby="own-tickets" className="flex flex-col gap-4">
      <h2 className="m-0 text-lg font-semibold" id="own-tickets">
        {t("own.title")}
      </h2>
      {user === undefined ? (
        <StudioContentLoading />
      ) : user === null ? (
        <div className="flex flex-col items-start gap-3">
          <Text color="secondary" size="sm">
            {t("own.signedOut")}
          </Text>
          <SignInButton size="md" />
        </div>
      ) : (
        <Found />
      )}
    </section>
  );
}

function Found() {
  const t = useWords();
  return (
    <TicketList
      as="writer"
      found={useAtomValue(ownTicketsAtom)}
      none={t("own.none")}
    />
  );
}
