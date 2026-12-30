import { AppHeader } from "@shikanime-studio/foundation/header";
import { usePages } from "../../hooks/usePages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchField } from "../search/SearchField";

/** The header of every app, with Reiya's search in its middle. */
export function Navbar() {
  const { home, pages } = usePages();
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="reiya"
      center={
        <div className="w-full max-w-xs">
          <SearchField size="sm" />
        </div>
      }
      home={home}
      links={pages}
    />
  );
}
