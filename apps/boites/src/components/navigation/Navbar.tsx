import { AppHeader } from "@shikanime-studio/foundation/header";
import { usePages } from "../../hooks/usePages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchedFiles } from "../search/SearchedFiles";

export function Navbar() {
  const { home, pages } = usePages();
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="boites"
      home={home}
      searched={SearchedFiles}
      links={pages}
    />
  );
}
