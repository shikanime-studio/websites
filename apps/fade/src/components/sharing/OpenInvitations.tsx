import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioStillComing } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { invitationsAtom, Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";

/** What someone was invited to, for them to join or decline. */
export function OpenInvitations() {
  const read = useAtomValue(invitationsAtom);
  const invitations = getOrElse(read, () => []);
  const t = useWords();
  if (isInitial(read)) return <StudioStillComing />;
  if (invitations.length === 0) return null;
  return (
    <div className="mb-8">
      <Card padding={0}>
        <ul aria-label={t("sharing.invitations")} className="flex flex-col">
          {invitations.map((invitation) => (
            <Invitation key={invitation.id} invitation={invitation} />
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
  const [given, setGiven] = useState<Answer | null>(null);
  const answer = (given: Answer, invitation: string) => {
    setGiven(given);
    void change(
      () =>
        answers[given]({ payload: { invitation }, reactivityKeys: Projects }),
      { TooMany: "sharing.tooMany" },
      "sharing.answerFailed",
    );
  };
  return { answer, answering: isChanging ? given : null };
}

function Invitation({
  invitation: { id, inviter, project, role },
}: {
  invitation: {
    readonly id: string;
    readonly inviter: string;
    readonly project: string;
    readonly role: GivenRole;
  };
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { answer, answering } = useAnswer();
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
          isDisabled={answering !== null}
          isLoading={answering === "decline"}
          {...onlineOnly}
          onClick={() => answer("decline", id)}
        />
        <Button
          label={t("sharing.join")}
          variant="primary"
          size="sm"
          isDisabled={answering !== null}
          isLoading={answering === "accept"}
          {...onlineOnly}
          onClick={() => answer("accept", id)}
        />
      </div>
    </li>
  );
}
