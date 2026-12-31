import type {
  SideType,
  TicketType,
} from "@shikanime-studio/support-sdk/contract";
import { Avatar } from "@astryxdesign/core/Avatar";
import {
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from "@astryxdesign/core/Chat";
import { Text } from "@astryxdesign/core/Text";
import { useWhen } from "../../hooks/useWhen";
import { useWords } from "../../i18n/messages";

/** What stands beside a message, and is no part of it. */
const small = (text: string) => (
  <Text color="secondary" size="sm">
    {text}
  </Text>
);

/** What was written in a ticket. What is of one's own side is on the right. */
export function Messages({ as, ticket }: { as: SideType; ticket: TicketType }) {
  const t = useWords();
  const when = useWhen();
  return (
    <ChatMessageList align="top" aria-label={t("ticket.messages")}>
      {ticket.messages.map(({ author, id, message, sentAt, side }) => {
        const name = author ?? t("ticket.stranger");
        return (
          <ChatMessage
            avatar={<Avatar name={name} size="sm" />}
            key={id}
            sender={side === as ? "user" : "assistant"}
          >
            <ChatMessageBubble
              metadata={small(when(sentAt))}
              name={small(
                side === "helper" ? t("ticket.fromStudio", { name }) : name,
              )}
            >
              <span className="wrap-anywhere whitespace-pre-wrap">
                {message}
              </span>
            </ChatMessageBubble>
          </ChatMessage>
        );
      })}
    </ChatMessageList>
  );
}
