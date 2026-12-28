import { SessionMenu } from "@shikanime-studio/app/auth/client";
import { NewsBell } from "@shikanime-studio/app/news/bell";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { usePages } from "../../hooks/usePages";
import { ACCOUNTS_SITE } from "../../lib/config";

export function Navbar() {
  const { home, pages } = usePages();
  return (
    <StudioHeader
      brand={{ name: "Transfert", ...home }}
      links={pages.map(({ href, label, active }) => ({ href, label, active }))}
      news={<NewsBell accountsSite={ACCOUNTS_SITE} app="transfert" />}
      renderLink={RouterLink}
      settings="/settings"
      user={<SessionMenu />}
    />
  );
}
