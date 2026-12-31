import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import type { Invited } from "../../lib/box/box-atoms";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomMount } from "@effect/atom-react";
import { EmailSchema } from "@shikanime-studio/fade-sdk/contract";
import { Cause, Exit, Option, Schema } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { inviteAtom } from "../../lib/box/box-atoms";
import { prepareBoitesAtom } from "../../lib/drive/drive-atoms";
import { RoleSelector } from "./RoleSelector";

const readEmail = Schema.decodeOption(EmailSchema);

/** Sends an invitation, and tells whether it could. */
function useInvite() {
  const why = useWhy();
  const toast = useToast();
  // Boites may ask in a window, which has to open at the press.
  useAtomMount(prepareBoitesAtom);
  const [{ waiting: isInviting }, invite] = useAtom(inviteAtom, {
    mode: "promiseExit",
  });
  const send = async (who: Invited): Promise<boolean> => {
    const exit = await invite(who);
    if (Exit.isSuccess(exit)) return true;
    if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: why(exit.cause), type: "error" });
    }
    return false;
  };
  return { send, isInviting };
}

/**
 * Invites an address to the open project. Only the owner can, and the others
 * see that.
 */
export function InviteSomeone({ isOwner }: { isOwner: boolean }) {
  const t = useWords();
  const { send, isInviting } = useInvite();
  const [written, setWritten] = useState("");
  const [role, setRole] = useState<GivenRole>("editor");
  const [isWrong, setIsWrong] = useState(false);

  const invite = async () => {
    const email = Option.getOrNull(readEmail(written));
    setIsWrong(email === null);
    if (email === null || isInviting) return;
    if (await send({ email, role })) setWritten("");
  };

  return (
    <div className="flex flex-col gap-3">
      <TextInput
        label={t("sharing.email")}
        description={t(isOwner ? "sharing.inviteHint" : "sharing.ownerOnly")}
        type="email"
        value={written}
        isDisabled={!isOwner}
        onChange={(value) => {
          setWritten(value);
          setIsWrong(false);
        }}
        onEnter={() => void invite()}
        {...(isWrong && {
          status: { type: "error", message: t("sharing.badEmail") },
        })}
      />
      <div className="flex items-center justify-between gap-2">
        <RoleSelector
          label={t("sharing.role")}
          isLabelHidden
          role={role}
          isDisabled={!isOwner}
          onChange={setRole}
        />
        <Button
          label={t("sharing.sendInvitation")}
          variant="primary"
          isLoading={isInviting}
          isDisabled={!isOwner || !written.trim()}
          onClick={() => void invite()}
        />
      </div>
    </div>
  );
}
