import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { authClient } from "../lib/auth-client";
import { sessionAtom } from "../rpc/client";
import { SearchField } from "./SearchField";

/** Reiya's slice of the shared header: a search field, its pages and
 *  the studio identity. Everything structural comes from the design package. */
export function Navbar() {
  const result = useAtomValue(sessionAtom);
  const session = isInitial(result)
    ? undefined
    : getOrElse(result, () => null);
  const navigate = useNavigate();
  const toast = useToast();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <StudioHeader
      brand={{
        name: "Reiya",
        href: "/",
      }}
      center={
        <div className="w-full max-w-xs">
          <SearchField size="sm" />
        </div>
      }
      links={[
        {
          href: "/explore",
          label: "Explore",
          active: pathname.startsWith("/explore"),
        },
        ...(session
          ? [
              {
                href: "/following",
                label: "Following",
                active: pathname.startsWith("/following"),
              },
            ]
          : []),
      ]}
      renderLink={RouterLink}
      user={
        <StudioUserMenu
          onAccount={() => void navigate({ to: "/user" })}
          signIn={() =>
            authClient.signIn
              .social({ provider: "accounts", callbackURL: "/" })
              .then(
                () => {},
                () => {
                  toast({
                    body: "Could not reach the Accounts Center",
                    type: "error",
                  });
                },
              )
          }
          onSignOut={() =>
            authClient.signOut().then(
              () => {
                window.location.assign("/");
              },
              () => {
                toast({ body: "Failed to sign out", type: "error" });
              },
            )
          }
          user={session}
        />
      }
    />
  );
}
