import { useAtomValue } from "@effect/atom-react";
import { StudioUserMenu } from "@shikanime-studio/design";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import {
  signInPage,
  signOutOfStudio,
  studioSessionAtom,
} from "../lib/studio";

/** Who is signed in to the studio, in the header of every page. */
export function AccountMenu() {
  const session = useAtomValue(studioSessionAtom);
  return (
    <StudioUserMenu
      onSignOut={signOutOfStudio}
      signIn={signInPage}
      user={isInitial(session) ? undefined : getOrElse(session, () => null)}
    />
  );
}
