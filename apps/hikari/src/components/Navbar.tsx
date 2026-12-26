import { useTranslator } from "@astryxdesign/core/i18n";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { sessionAtom } from "../lib/atoms";
import { authClient } from "../lib/auth-client";
import { LanguagePicker } from "./LanguagePicker";
import { NotificationsBell } from "./NotificationsBell";

/** Hikari's slice of the shared band: language, notifications, session. */
export function Navbar() {
  const result = useAtomValue(sessionAtom);
  const session = isInitial(result)
    ? undefined
    : getOrElse(result, () => null);
  const t = useTranslator();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <StudioHeader
      actions={session ? <NotificationsBell /> : null}
      brand={{
        name: "Hikari",
        href: "/",
      }}
      language={<LanguagePicker />}
      links={
        session
          ? [
              {
                href: "/",
                label: t("nav.commissions"),
                active: pathname === "/",
              },
            ]
          : []
      }
      renderLink={RouterLink}
      user={
        <StudioUserMenu
          labels={{
            signIn: t("nav.signIn"),
            signOut: t("nav.signOut"),
            account: t("nav.account"),
          }}
          signIn={async () => {
            await authClient.signIn.social({
              provider: "google",
              callbackURL: "/",
            });
          }}
          onSignOut={async () => {
            await authClient.signOut();
            // Loads the app again on purpose: nothing read for them stays.
            window.location.assign("/");
          }}
          user={session}
        />
      }
    />
  );
}
