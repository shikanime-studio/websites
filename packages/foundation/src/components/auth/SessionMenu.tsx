import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { StudioUserMenu } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { useState, useTransition } from "react";
import {
  useDoors,
  useSession,
  useStudioUser,
  useWayIn,
} from "../../auth/use-session";

/** `StudioUserMenu`, for who is signed in to this app. */
export function SessionMenu({
  signInPage,
  ...menu
}: {
  /** Where they sign in, when the app has a page for it. Null when on it. */
  signInPage?: string | null | undefined;
  onAccount?: () => void;
  items?: DropdownMenuItemData[];
}) {
  const user = useStudioUser();
  const { signOut } = useDoors();
  const { unsent } = useSession();
  const words = useStudioWords();
  const [isAsking, setIsAsking] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  return (
    <>
      <StudioUserMenu
        onSignOut={async () => {
          if ((await Effect.runPromise(unsent)) > 0) setIsAsking(true);
          else await signOut();
        }}
        signIn={useWayIn(signInPage)}
        user={user}
        {...menu}
      />
      {isAsking && (
        <AlertDialog
          actionLabel={words.signOut}
          description={words.signOutUnsentBody}
          isActionLoading={isLeaving}
          isOpen
          onAction={() => {
            startLeaving(async () => {
              await signOut();
              setIsAsking(false);
            });
          }}
          onOpenChange={setIsAsking}
          title={words.signOutUnsent}
        />
      )}
    </>
  );
}
