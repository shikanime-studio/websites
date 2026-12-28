import { SessionMenu, useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { usePages } from "../hooks/usePages";
import { NotificationsBell } from "./NotificationsBell";

export function Navbar() {
  const user = useStudioUser();
  const pages = usePages();

  return (
    <StudioHeader
      actions={user ? <NotificationsBell /> : null}
      brand={{
        name: "Sorties",
        href: "/",
      }}
      links={pages.map(({ href, label, active }) => ({ href, label, active }))}
      renderLink={RouterLink}
      settings="/settings"
      user={<SessionMenu />}
    />
  );
}
