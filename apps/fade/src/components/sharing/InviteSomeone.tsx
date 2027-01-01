import type { ActionState } from "@shikanime-studio/design";
import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import type { Invited } from "../../lib/box/box-atoms";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomMount } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { EmailSchema } from "@shikanime-studio/fade-sdk/contract";
import { actionOfResult } from "@shikanime-studio/foundation/task";
import { Cause, Exit, Option, Schema } from "effect";
import { useState } from "react";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { inviteAtom } from "../../lib/box/box-atoms";
import { prepareBoitesAtom } from "../../lib/drive/drive-atoms";
import { Needing } from "../attention/Needing";
import { RoleSelector } from "./RoleSelector";

const readEmail = Schema.decodeOption(EmailSchema);

/** Sends an invitation, and tells whether it could. */
function useInvite() {
  const why = useWhy();
  const toast = useToast();
  // Boites may ask in a window, which has to open at the press.
  useAtomMount(prepareBoitesAtom);
  const [inviting, invite] = useAtom(inviteAtom, {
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
  return { send, action: actionOfResult(inviting) };
}

/**
 * Invites an address to the open project. Only the owner can, and the others
 * see that.
 */
export function InviteSomeone({ isOwner }: { isOwner: boolean }) {
  const t = useWords();
  const { send, action } = useInvite();
  const [written, setWritten] = useState("");
  const [role, setRole] = useState<GivenRole>("editor");
  const [isWrong, setIsWrong] = useState(false);

  const invite = async () => {
    const email = Option.getOrNull(readEmail(written));
    setIsWrong(email === null);
    if (email === null || action === "doing") return;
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RoleSelector
          label={t("sharing.role")}
          isLabelHidden
          role={role}
          isDisabled={!isOwner}
          onChange={setRole}
        />
        <SendKey
          action={action}
          isDisabled={!isOwner || !written.trim()}
          onSend={() => void invite()}
        />
      </div>
    </div>
  );
}

function SendKey({
  action,
  isDisabled,
  onSend,
}: {
  action: ActionState;
  isDisabled: boolean;
  onSend: () => void;
}) {
  const t = useWords();
  return (
    <Needing of="connection">
      {(off) => (
        <StudioActionButton
          label={t("sharing.sendInvitation")}
          variant="primary"
          state={action}
          isDisabled={isDisabled}
          {...off}
          onClick={onSend}
        />
      )}
    </Needing>
  );
}
