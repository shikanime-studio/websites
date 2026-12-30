import { AppHeader } from "@shikanime-studio/foundation/header";
import { usePages } from "../../hooks/usePages";
import { ACCOUNTS_SITE } from "../../lib/config";

export function Navbar() {
  const { home, pages } = usePages();
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="transfert"
      home={home}
      links={pages}
    />
  );
}
