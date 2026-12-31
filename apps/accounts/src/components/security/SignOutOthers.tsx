import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh } from "@effect/atom-react";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { sessionsAtom } from "../../lib/atoms";
import { authClient } from "../../lib/auth-client";

/** Ends every session but the one here. */
export function SignOutOthers() {
  const t = useWords();
  const refresh = useAtomRefresh(sessionsAtom);
  const { change, isChanging } = useChange();

  async function signOut() {
    const isDone = await change(
      () =>
        Effect.runPromiseExit(askAuth(() => authClient.revokeOtherSessions())),
      nothingOwn,
    );
    if (isDone) refresh();
  }

  return (
    <Button
      label={t("security.signOutOthers")}
      variant="secondary"
      size="sm"
      isLoading={isChanging}
      onClick={() => {
        void signOut();
      }}
    />
  );
}
