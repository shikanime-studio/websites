import { AppHeader } from "@shikanime-studio/foundation/header";
import { useMatchRoute, useNavigate } from "@tanstack/react-router";
import { useOwnDevice } from "../../hooks/useOwnDevice";
import { usePages } from "../../hooks/usePages";
import { SITE } from "../../lib/config";
import { SearchedAccount } from "../search/SearchedAccount";

export function Navbar() {
  useOwnDevice();
  const navigate = useNavigate();
  const { home, pages } = usePages();
  const isSigningIn = Boolean(useMatchRoute()({ to: "/login" }));
  return (
    <AppHeader
      accountsSite={SITE}
      app="accounts"
      home={home}
      searched={SearchedAccount}
      links={pages}
      onAccount={() => void navigate({ to: "/settings" })}
      settings="/preferences"
      signInPage={isSigningIn ? null : "/login"}
    />
  );
}
