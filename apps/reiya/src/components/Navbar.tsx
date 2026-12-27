import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";
import { sessionAtom } from "../rpc/client";
import { SearchField } from "./SearchField";

const APP_NAME = "Reiya";

/** Reiya's slice of the shared header: a search field, its pages and
 *  the studio identity. Everything structural comes from the design package. */
export function Navbar() {
  const t = useWords();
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
        name: APP_NAME,
        href: "/",
      }}
      center={
        <div className="w-full max-w-xs">
          <SearchField size="sm" />
        </div>
      }
      language={<StudioLanguagePicker />}
      links={[
        {
          href: "/explore",
          label: t("nav.explore"),
          active: pathname.startsWith("/explore"),
        },
        ...(session
          ? [
              {
                href: "/following",
                label: t("nav.following"),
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
              .then(({ error }) => {
                if (!error) return;
                toast({
                  body: refusalOf(error, t("signIn.failed")),
                  type: "error",
                });
              })
          }
          onSignOut={() =>
            authClient.signOut().then(
              () => {
                window.location.assign("/");
              },
              () => {
                toast({ body: t("signOut.failed"), type: "error" });
              },
            )
          }
          user={session}
        />
      }
    />
  );
}
