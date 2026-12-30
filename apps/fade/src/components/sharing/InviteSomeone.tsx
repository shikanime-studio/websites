import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { EmailSchema } from "@shikanime-studio/fade-sdk/contract";
import { Option, Schema } from "effect";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";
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
      {
        AlreadyInProject: "sharing.alreadyIn",
        TooMany: "sharing.tooMany",
      },
    );
    if (isSent) setWritten("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Text weight="semibold">{t("sharing.invite")}</Text>
        <Text size="sm" color="secondary">
          {t(isOwner ? "sharing.inviteHint" : "sharing.ownerOnly")}
        </Text>
      </div>
      <TextInput
        label={t("sharing.email")}
        type="email"
        value={written}
        isDisabled={!isOwner}
        onChange={(value) => {
          setWritten(value);
          setIsWrong(false);
        }}
        onEnter={() => void send()}
        {...(isWrong && {
          status: { type: "error", message: t("sharing.badEmail") },
        })}
      />
      <RoleSelector
        label={t("sharing.role")}
        role={role}
        isDisabled={!isOwner}
        onChange={setRole}
      />
      <Button
        label={t("sharing.sendInvitation")}
        variant="primary"
        isLoading={isChanging}
        isDisabled={!isOwner || !written.trim()}
        onClick={() => void send()}
      />
    </div>
  );
}
