import { AppHeader } from "@shikanime-studio/foundation/header";
import { useRouterState } from "@tanstack/react-router";
import { ACCOUNTS_SITE } from "../../lib/config";

/** The header of every app. All that Links does is on its first page. */
export function Navbar() {
  const active = useRouterState({
    select: ({ location }) => location.pathname === "/",
  });
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="links"
      home={{ href: "/", active }}
    />
  );
}
