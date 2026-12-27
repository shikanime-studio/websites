import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";
import { usageAtom } from "../lib/drive/drive-atoms";
import { sessionAtom } from "../lib/session";

/** The way to the drive is only shown to who has one. */
export function Navbar() {
  const t = useWords();
  const hasDrive = AsyncResult.isSuccess(useAtomValue(usageAtom));
  const session = useAtomValue(sessionAtom);
  const toast = useToast();
  const isDrive = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/drive"),
  });
  const links = [
    { href: "/", label: t("nav.send"), active: !isDrive },
    { href: "/drive", label: t("nav.drive"), active: isDrive },
  ];
  return (
    <StudioHeader
      brand={{ name: "Transfert", href: "/" }}
      language={<StudioLanguagePicker />}
      links={hasDrive ? links : []}
      // The links are hidden on a phone, where one place to go is enough.
      menu={
        hasDrive
          ? RouterLink({
              className: "studio-nav-link",
              ...(isDrive
                ? { href: "/", children: t("nav.send") }
                : { href: "/drive", children: t("nav.drive") }),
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
              .then(({ error }) => {
                if (!error) return;
                toast({
                  body: refusalOf(error, t("signIn.failed")),
                  type: "error",
                });
              })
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
