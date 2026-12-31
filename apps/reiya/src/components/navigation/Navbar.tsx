import { AppHeader } from "@shikanime-studio/foundation/header";
import { usePages } from "../../hooks/usePages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchedCards } from "../search/SearchedCards";

export function Navbar() {
  const { home, pages } = usePages();
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="reiya"
      home={home}
      searched={SearchedCards}
      links={pages}
    />
  );
}
