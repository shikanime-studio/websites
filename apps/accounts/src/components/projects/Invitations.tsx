import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomSuspense } from "@effect/atom-react";
import { useChange } from "../../hooks/useChange";
import { useProjectRefusals } from "../../hooks/useProjectRefusals";
import { useWords } from "../../i18n/messages";
import { invitationsAtom, Projects } from "../../lib/atoms";
import { Client } from "../../rpc/client";

/** What someone was invited to, for them to join or decline. */
export function Invitations() {
  const t = useWords();
  const invitations = useAtomSuspense(invitationsAtom).value;
  const answer = useAtomSet(Client.mutation("answerInvitation"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const refusals = useProjectRefusals();
  if (invitations.length === 0) return null;
  const reply = (invitation: string, isAccepted: boolean) =>
    void change(
      () =>
        answer({
          payload: { invitation, isAccepted },
          reactivityKeys: Projects,
        }),
      refusals,
    );
  return (
    <Card padding={0}>
      <ul className="flex flex-col">
        {invitations.map(({ id, inviter, project, role }) => (
          <li
            key={id}
            className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 first:border-t-0"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <Text size="sm" weight="semibold">
                {t("projects.invitedTo", { name: inviter, project })}
              </Text>
              <Text size="sm" color="secondary">
                {t(`project.${role}`)}
              </Text>
            </div>
            <div className="flex gap-2">
              <Button
                label={t("projects.decline")}
                variant="secondary"
                size="sm"
                isDisabled={isChanging}
                onClick={() => reply(id, false)}
              />
              <Button
                label={t("projects.join")}
                variant="primary"
                size="sm"
                isDisabled={isChanging}
                onClick={() => reply(id, true)}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
