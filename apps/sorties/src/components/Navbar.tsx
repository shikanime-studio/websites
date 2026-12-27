import { useAtomValue } from "@effect/atom-react";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useWords } from "../i18n/messages";
import { sessionAtom } from "../lib/atoms";
import { authClient } from "../lib/auth-client";
import { forgetDrafts } from "../lib/draft";
import { NotificationsBell } from "./NotificationsBell";

export function Navbar() {
  const result = useAtomValue(sessionAtom);
  const session = isInitial(result)
    ? undefined
    : getOrElse(result, () => null);
  const t = useWords();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <StudioHeader
      actions={session ? <NotificationsBell /> : null}
      brand={{
        name: "Sorties",
        href: "/",
      }}
      language={<StudioLanguagePicker />}
      links={
        session
          ? [
              {
                href: "/",
                label: t("nav.sorties"),
                active: pathname === "/",
              },
              {
                href: "/profile",
                label: t("nav.profile"),
                active: pathname === "/profile",
              },
            ]
          : []
      }
      renderLink={RouterLink}
      user={
        <StudioUserMenu
          signIn={async () => {
            await authClient.signIn.social({
              provider: "accounts",
              callbackURL: "/",
            });
          }}
          onSignOut={async () => {
            await authClient.signOut();
            forgetDrafts(window.sessionStorage);
            // Loads the app again on purpose: nothing read for them stays.
            window.location.assign("/");
          }}
          user={session}
        />
      }
    />
  );
}
