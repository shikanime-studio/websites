import { AppHeader } from "@shikanime-studio/foundation/header";
import { useRouterState } from "@tanstack/react-router";
import { ACCOUNTS_SITE } from "../../lib/config";
import { SearchedTickets } from "../search/SearchedTickets";

/** The header of every app. Support has one page, so nothing else is in it. */
export function Navbar() {
  const active = useRouterState({
    select: ({ location }) => location.pathname === "/",
  });
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="support"
      invitesToInstall="never"
      home={{ href: "/", active }}
      searched={SearchedTickets}
    />
  );
}
