import { SessionMenu, useStudioUser } from "@shikanime-studio/app/auth/client";
import { NewsBell } from "@shikanime-studio/app/news/bell";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchField } from "../search/SearchField";

const APP_NAME = "Reiya";

/** Reiya's slice of the shared header: a search field, its pages and
 *  the studio identity. Everything structural comes from the design package. */
export function Navbar() {
  const t = useWords();
  const user = useStudioUser();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <StudioHeader
      brand={{
        name: APP_NAME,
        href: "/",
        active: pathname === "/",
      }}
      center={
        <div className="w-full max-w-xs">
          <SearchField size="sm" />
        </div>
      }
      links={[
        {
          href: "/explore",
          label: t("nav.explore"),
          active: pathname.startsWith("/explore"),
        },
        ...(user
          ? [
              {
                href: "/following",
                label: t("nav.following"),
                active: pathname.startsWith("/following"),
              },
            ]
          : []),
      ]}
      news={<NewsBell accountsSite={ACCOUNTS_SITE} app="reiya" />}
      renderLink={RouterLink}
      settings="/settings"
      user={<SessionMenu />}
    />
  );
}
