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
  const t = useWords();
  const invitations = getOrElse(useAtomValue(invitationsAtom), () => []);
  const accept = useAtomSet(Client.mutation("acceptInvitation"), {
    mode: "promiseExit",
  });
  const decline = useAtomSet(Client.mutation("declineInvitation"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  if (invitations.length === 0) return null;
  const reply = (answer: typeof accept | typeof decline, invitation: string) =>
    void change(
      () =>
        answer({
          payload: { invitation },
          reactivityKeys: Projects,
        }),
      { TooMany: "sharing.tooMany" },
      "sharing.answerFailed",
    );
  return (
    <div className="mb-8">
      <Card padding={0}>
        <ul aria-label={t("sharing.invitations")} className="flex flex-col">
          {invitations.map(({ id, inviter, project, role }) => (
            <li
              key={id}
              className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 first:border-t-0"
            >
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
                  isDisabled={isChanging}
                  onClick={() => reply(decline, id)}
                />
                <Button
                  label={t("sharing.join")}
                  variant="primary"
                  size="sm"
                  isDisabled={isChanging}
                  onClick={() => reply(accept, id)}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
