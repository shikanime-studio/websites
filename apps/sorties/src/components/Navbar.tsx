import { SessionMenu, useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioHeader } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";
import { NotificationsBell } from "./NotificationsBell";

export function Navbar() {
  const user = useStudioUser();
  const t = useWords();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <StudioHeader
      actions={user ? <NotificationsBell /> : null}
      brand={{
        name: "Sorties",
        href: "/",
      }}
      language={<StudioLanguagePicker />}
      links={
        user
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
      user={<SessionMenu />}
    />
  );
}
