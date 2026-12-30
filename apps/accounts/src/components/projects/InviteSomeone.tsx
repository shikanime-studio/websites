import type { GivenRole } from "@shikanime-studio/app/access/project-roles";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { Option, Schema } from "effect";
import { useState } from "react";
import { useChange } from "../../hooks/useChange";
import { useProjectRefusals } from "../../hooks/useProjectRefusals";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/atoms";
import { Client } from "../../rpc/client";
import { EmailSchema } from "../../rpc/contract";
import { RoleSelector } from "./RoleSelector";

const readEmail = Schema.decodeOption(EmailSchema);

/** Invites an address. Only the owner can, and the others see that. */
export function InviteSomeone({
  project,
  isOwner,
}: {
  project: string;
  isOwner: boolean;
}) {
  const t = useWords();
  const invite = useAtomSet(Client.mutation("invite"), { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const refusals = useProjectRefusals();
  const [written, setWritten] = useState("");
  const [role, setRole] = useState<GivenRole>("editor");
  const [isWrong, setIsWrong] = useState(false);

  const send = async () => {
    const email = Option.getOrNull(readEmail(written));
    setIsWrong(email === null);
    if (email === null || isChanging) return;
    const isSent = await change(
      () =>
        invite({
          payload: { project, email, role },
          reactivityKeys: Projects,
        }),
      refusals,
    );
    if (isSent) setWritten("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Text weight="semibold">{t("project.invite")}</Text>
        <Text size="sm" color="secondary">
          {t(isOwner ? "project.inviteHint" : "project.ownerOnly")}
        </Text>
      </div>
      <TextInput
        label={t("project.email")}
        type="email"
        value={written}
        isDisabled={!isOwner}
        onChange={(value) => {
          setWritten(value);
          setIsWrong(false);
        }}
        onEnter={() => void send()}
        {...(isWrong && {
          status: { type: "error", message: t("project.badEmail") },
        })}
      />
      <RoleSelector
        label={t("project.role")}
        role={role}
        isDisabled={!isOwner}
        onChange={setRole}
      />
      <Button
        label={t("project.sendInvitation")}
        variant="primary"
        isLoading={isChanging}
        isDisabled={!isOwner || !written.trim()}
        onClick={() => void send()}
      />
    </div>
  );
}
