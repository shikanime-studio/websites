import { SessionMenu } from "@shikanime-studio/app/auth/client";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { usePages } from "../hooks/usePages";

export function Navbar() {
  const { home, pages } = usePages();
  return (
    <StudioHeader
      brand={{ name: "Transfert", ...home }}
      links={pages.map(({ href, label, active }) => ({ href, label, active }))}
      renderLink={RouterLink}
      settings="/settings"
      user={<SessionMenu />}
    />
  );
}
