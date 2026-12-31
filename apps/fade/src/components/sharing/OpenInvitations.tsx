import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { invitationsAtom, Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";

/** What someone was invited to, for them to join or decline. */
export function OpenInvitations() {
  const invitations = getOrElse(useAtomValue(invitationsAtom), () => []);
  const t = useWords();
  const { answer, isAnswering } = useAnswer();
  if (invitations.length === 0) return null;
  return (
    <div className="mb-8">
      <Card padding={0}>
        <ul aria-label={t("sharing.invitations")} className="flex flex-col">
          {invitations.map((invitation) => (
            <Invitation
              key={invitation.id}
              invitation={invitation}
              isDisabled={isAnswering}
              onAnswer={answer}
            />
          ))}
        </ul>
      </Card>
    </div>
  );
}

type Answer = "accept" | "decline";

function useAnswer() {
  const mode = { mode: "promiseExit" } as const;
  const answers = {
    accept: useAtomSet(Client.mutation("acceptInvitation"), mode),
    decline: useAtomSet(Client.mutation("declineInvitation"), mode),
  };
  const { change, isChanging } = useChange();
  const answer = (given: Answer, invitation: string) =>
    void change(
      () =>
        answers[given]({ payload: { invitation }, reactivityKeys: Projects }),
      { TooMany: "sharing.tooMany" },
      "sharing.answerFailed",
    );
  return { answer, isAnswering: isChanging };
}

function Invitation({
  invitation: { id, inviter, project, role },
  isDisabled,
  onAnswer,
}: {
  invitation: {
    readonly id: string;
    readonly inviter: string;
    readonly project: string;
    readonly role: GivenRole;
  };
  isDisabled: boolean;
  onAnswer: (given: Answer, invitation: string) => void;
}) {
  const t = useWords();
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 first:border-t-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <Text size="sm" weight="semibold">
          {t("sharing.invitedTo", { name: inviter, project })}
        </Text>
        <Text size="sm" color="secondary">
          {t(`sharing.${role}`)}
        </Text>
      </div>
      <div className="flex gap-2">
        <Button
          label={t("sharing.decline")}
          variant="secondary"
          size="sm"
          isDisabled={isDisabled}
          onClick={() => onAnswer("decline", id)}
        />
        <Button
          label={t("sharing.join")}
          variant="primary"
          size="sm"
          isDisabled={isDisabled}
          onClick={() => onAnswer("accept", id)}
        />
      </div>
    </li>
  );
}
