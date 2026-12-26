import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { authClient } from "../lib/auth-client";
import { usageAtom } from "../lib/drive-atoms";
import { sessionAtom } from "../lib/session";

/** The way to the drive is only shown to who has one. */
export function Navbar() {
  const hasDrive = AsyncResult.isSuccess(useAtomValue(usageAtom));
  const session = useAtomValue(sessionAtom);
  const toast = useToast();
  const isDrive = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/drive"),
  });
  const links = [
    { href: "/", label: "Send", active: !isDrive },
    { href: "/drive", label: "Drive", active: isDrive },
  ];
  return (
    <StudioHeader
      brand={{ name: "Transfert", href: "/" }}
      links={hasDrive ? links : []}
      // The links are hidden on a phone, where one place to go is enough.
      menu={
        hasDrive
          ? RouterLink({
              className: "studio-nav-link",
              ...(isDrive
                ? { href: "/", children: "Send" }
                : { href: "/drive", children: "Drive" }),
            })
          : null
      }
      renderLink={RouterLink}
      user={
        <StudioUserMenu
          signIn={() =>
            authClient.signIn
              .social({
                provider: "accounts",
                callbackURL: window.location.pathname,
              })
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
          onSignOut={async () => {
            await authClient.signOut();
            // Loads the app again on purpose: nothing read for them stays.
            window.location.assign("/");
          }}
          user={
            AsyncResult.isInitial(session)
              ? undefined
              : AsyncResult.getOrElse(session, () => null)
          }
        />
      }
    />
  );
}
