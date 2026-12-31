import { AppHeader } from "@shikanime-studio/foundation/header";
import { useRouterState } from "@tanstack/react-router";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchedLinks } from "../search/SearchedLinks";

/** Its first page is the only one, so there are no links to others. */
export function Navbar() {
  const active = useRouterState({
    select: ({ location }) => location.pathname === "/",
  });
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="transfert"
      home={{ href: "/", active }}
      searched={SearchedLinks}
    />
  );
}
