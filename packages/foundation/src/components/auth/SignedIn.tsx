import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { ReactNode } from "react";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioTogether } from "@shikanime-studio/design";
import { useStudioUser } from "../../auth/use-session";
import { SignInButton } from "./SignInButton";

/**
 * What there is only for who is signed in, such as a list of theirs. Others get
 * the way in, in its place. A single tool is greyed instead, by its need.
 */
export function SignedIn({
  why,
  icon,
  callbackURL,
  waiting,
  children,
}: {
  /** What signing in is for, as a sentence. */
  why: string;
  icon?: ReactNode;
  /** Where to be once signed in. By default, the page they are on. */
  callbackURL?: string;
  /** What stands there until it is known who is there. */
  waiting?: ReactNode;
  children: (user: StudioUser) => ReactNode;
}) {
  const user = useStudioUser();
  const wayIn = (
    <EmptyState
      actions={
        <SignInButton
          size="md"
          {...(callbackURL === undefined ? {} : { callbackURL })}
        />
      }
      icon={icon}
      isCompact
      title={why}
    />
  );
  return (
    <StudioTogether isRead={user !== undefined} waiting={waiting}>
      {user ? children(user) : user === null && wayIn}
    </StudioTogether>
  );
}
