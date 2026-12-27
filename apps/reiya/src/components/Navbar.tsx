import { SessionMenu, useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioHeader } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";
import { SearchField } from "./SearchField";

const APP_NAME = "Reiya";

/** Reiya's slice of the shared header: a search field, its pages and
 *  the studio identity. Everything structural comes from the design package. */
export function Navbar() {
  const t = useWords();
  const user = useStudioUser();
  const navigate = useNavigate();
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
      renderLink={RouterLink}
      user={<SessionMenu onAccount={() => void navigate({ to: "/user" })} />}
    />
  );
}
