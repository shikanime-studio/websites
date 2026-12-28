import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { sessionsAtom } from "../../lib/atoms";
import { authClient } from "../../lib/auth-client";

/** Ends every session but the one here. */
export function SignOutOthers() {
  const t = useWords();
  const toast = useToast();
  const refresh = useAtomRefresh(sessionsAtom);
  const [isWorking, setIsWorking] = useState(false);

  async function signOut() {
    setIsWorking(true);
    const { error } = await authClient.revokeOtherSessions();
    setIsWorking(false);
    if (error) {
      const own = t("security.signOutOthersFailed");
      toast({ body: refusalOf(error, own), type: "error" });
      return;
    }
    refresh();
  }

  return (
    <Button
      label={t("security.signOutOthers")}
      variant="secondary"
      size="sm"
      isLoading={isWorking}
      onClick={() => {
        void signOut();
      }}
    />
  );
}
