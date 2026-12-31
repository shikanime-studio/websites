import type {
  SideType,
  TicketType,
} from "@shikanime-studio/support-sdk/contract";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { match } from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { ticketAtom } from "../../rpc/client";
import { Answer } from "./Answer";
import { AnswerByEmail } from "./AnswerByEmail";
import { HelperSelector } from "./HelperSelector";
import { Messages } from "./Messages";
import { SettleButton } from "./SettleButton";
import { StateBadge } from "./StateBadge";

/** A ticket, for who wrote it or for who treats it. */
export function Ticket({ as, id }: { as: SideType; id: string }) {
  const refusal = useRefusal();
  return match(useAtomValue(ticketAtom({ id, as })), {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => <FailureText cause={cause} own={refusal} />,
    onSuccess: ({ value }) => <Opened as={as} ticket={value} />,
  });
}

function Opened({ as, ticket }: { as: SideType; ticket: TicketType }) {
  const t = useWords();
  const heading = useId();
  const { app, reach, state, title, writer } = ticket;
  const from = writer ?? t("ticket.stranger");
  const about = [
    subjectOf(app),
    ...(as === "helper" ? [reach._tag === "Email" ? reach.email : from] : []),
  ].join(" · ");
  return (
    <section aria-labelledby={heading} className="flex flex-col gap-6">
      <header className="border-border flex flex-col gap-3 border-b pb-4">
        <h1 className="m-0 text-xl font-semibold wrap-anywhere" id={heading}>
          {title}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <StateBadge as={as} state={state} />
          <Text color="secondary" size="sm">
            {about}
          </Text>
          <span className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {as === "helper" && <HelperSelector ticket={ticket} />}
            <SettleButton as={as} ticket={ticket} />
          </span>
        </div>
      </header>
      <Messages as={as} ticket={ticket} />
      {as === "helper" && reach._tag !== "Account" ? (
        <AnswerByEmail ticket={ticket} />
      ) : (
        <Answer as={as} ticket={ticket} />
      )}
    </section>
  );
}
