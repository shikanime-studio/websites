import { AppHeader } from "@shikanime-studio/foundation/header";
import { useRouterState } from "@tanstack/react-router";
import { ACCOUNTS_SITE } from "../../lib/config";

export function Navbar() {
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  return (
    <AppHeader
      accountsSite={ACCOUNTS_SITE}
      app="sorties"
      home={{ href: "/", active: pathname === "/" }}
      links={[]}
    />
  );
}
