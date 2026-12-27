import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import { StudioUserMenu } from "@shikanime-studio/design";
import { useDoors, useStudioUser } from "../../auth/use-session";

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
  return (
    <StudioUserMenu
      onSignOut={signOut}
      signIn={signInPage ?? (() => signIn())}
      user={user}
      {...menu}
    />
  );
}
