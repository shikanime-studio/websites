import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { StudioLanguagePicker, useStudioWords } from "@shikanime-studio/design/i18n";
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
  const studio = useStudioWords();
  const toast = useToast();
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
            const { error } = await authClient.signIn.social({
              provider: "accounts",
              callbackURL: "/",
            });
            if (!error) return;
            toast({ body: refusalOf(error, studio.signInFailed), type: "error" });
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
