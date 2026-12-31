import { AppHeader } from "@shikanime-studio/foundation/header";
import { usePages } from "../../hooks/usePages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchedLinks } from "../search/SearchedLinks";

export function Navbar() {
  const { home, pages } = usePages();
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="transfert"
      home={home}
      searched={SearchedLinks}
      links={pages}
    />
  );
}
