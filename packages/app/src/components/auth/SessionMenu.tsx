import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { StudioUserMenu } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { useState } from "react";
import { useDoors, useSession, useStudioUser } from "../../auth/use-session";

/** `StudioUserMenu`, for who is signed in to this app. */
export function SessionMenu({
  signInPage,
  ...menu
}: {
  /** Where they sign in, when the app has a page for it. */
  signInPage?: string;
  onAccount?: () => void;
  items?: DropdownMenuItemData[];
}) {
  const user = useStudioUser();
  const { signIn, signOut } = useDoors();
  const { unsent } = useSession();
  const words = useStudioWords();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <StudioUserMenu
        onSignOut={async () => {
          if ((await Effect.runPromise(unsent)) > 0) setIsAsking(true);
          else await signOut();
        }}
        signIn={signInPage ?? (() => signIn())}
        user={user}
        {...menu}
      />
      {isAsking && (
        <AlertDialog
          actionLabel={words.signOut}
          description={words.signOutUnsentBody}
          isOpen
          onAction={async () => {
            await signOut();
            setIsAsking(false);
          }}
          onOpenChange={setIsAsking}
          title={words.signOutUnsent}
        />
      )}
    </>
  );
}
