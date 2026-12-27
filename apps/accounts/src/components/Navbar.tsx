import { useAtomValue } from "@effect/atom-react";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useMatchRoute, useNavigate } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { sessionAtom } from "../lib/atoms";
import { signOut } from "../lib/sign-out";

export function Navbar() {
  const session = useAtomValue(sessionAtom);
  const navigate = useNavigate();
  const matchRoute = useMatchRoute();
  const user = isInitial(session)
    ? undefined
    : (getOrElse(session, () => null)?.user ?? null);
  const isSigningIn = !user && Boolean(matchRoute({ to: "/login" }));

  return (
    <StudioHeader
      brand={{ name: "Accounts", href: "/" }}
      language={<StudioLanguagePicker />}
      renderLink={RouterLink}
      user={
        isSigningIn ? null : (
          <StudioUserMenu
            onAccount={() => void navigate({ to: "/settings" })}
            onSignOut={signOut}
            signIn="/login"
            user={user}
          />
        )
      }
    />
  );
}
