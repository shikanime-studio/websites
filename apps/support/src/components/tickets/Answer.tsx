import type {
  SideType,
  TicketType,
} from "@shikanime-studio/support-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { longestFeedback } from "@shikanime-studio/support-sdk/feedback";
import { useState } from "react";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { answerTicketAtom, TicketKeys } from "../../rpc/client";

/** Where to go on writing in a ticket. What is written stays until it is sent. */
export function Answer({ as, ticket }: { as: SideType; ticket: TicketType }) {
  const t = useWords();
  const refusal = useRefusal();
  const answer = useAtomSet(answerTicketAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const onlineOnly = useOnlineOnly();
  const [message, setMessage] = useState("");

  const send = async () => {
    const isSent = await change(
      () =>
        answer({
          payload: { id: ticket.id, as, message },
          reactivityKeys: TicketKeys,
        }),
      refusal,
    );
    if (isSent) setMessage("");
  };

  return (
    <div className="flex flex-col items-start gap-3">
      <TextArea
        isReadOnly={isChanging}
        label={t(`answer.${as}`)}
        onChange={(next) => setMessage(next.slice(0, longestFeedback))}
        rows={4}
        value={message}
        width="100%"
        {...(ticket.state === "closed" && {
          description: t("answer.closed"),
        })}
      />
      <Button
        isLoading={isChanging}
        label={t("answer.send")}
        onClick={() => void send()}
        variant="primary"
        {...(message.trim() === "" && {
          isDisabled: true,
          tooltip: t("answer.empty"),
        })}
        {...onlineOnly}
      />
    </div>
  );
}
