import { useAtomRefresh } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { sessionsAtom } from "../../lib/atoms";
import { authClient } from "../../lib/auth-client";

/** Ends every session but the one here. */
export function SignOutOthers() {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const refresh = useAtomRefresh(sessionsAtom);
  const { action, change } = useChange();

  async function signOut() {
    const isDone = await change(
      () =>
        Effect.runPromiseExit(askAuth(() => authClient.revokeOtherSessions())),
      nothingOwn,
    );
    if (isDone) refresh();
  }

  return (
    <StudioActionButton
      label={t("security.signOutOthers")}
      variant="secondary"
      size="sm"
      state={action}
      {...onlineOnly}
      onClick={() => {
        void signOut();
      }}
    />
  );
}
