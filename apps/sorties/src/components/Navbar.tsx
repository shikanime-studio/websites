import { useTranslator } from "@astryxdesign/core/i18n";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { Link, useRouterState } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { sessionAtom } from "../lib/atoms";
import { LanguagePicker } from "./LanguagePicker";
import { LogoutButton } from "./LogoutButton";
import { NotificationsBell } from "./NotificationsBell";
import { SignInButton } from "./SignInButton";

export function Navbar() {
  const session = getOrElse(useAtomValue(sessionAtom), () => null);
  const t = useTranslator();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <StudioHeader
      actions={
        <>
          <div className="hidden sm:block">
            <LanguagePicker />
          </div>
          {session ? (
            <>
              <NotificationsBell />
              <LogoutButton />
            </>
          ) : (
            <SignInButton
              label={t("nav.signIn")}
              size="sm"
              variant="secondary"
            />
          )}
        </>
      }
      brand={{
        name: "Sorties",
        href: "/",
      }}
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
      renderLink={({ href, className, children, ...rest }) => (
        <Link className={className} to={href} {...rest}>
          {children}
        </Link>
      )}
    />
  );
}
