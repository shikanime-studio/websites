import { SessionMenu, useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useMatchRoute, useNavigate } from "@tanstack/react-router";

export function Navbar() {
  const navigate = useNavigate();
  const matchRoute = useMatchRoute();
  const isSigningIn = !useStudioUser() && Boolean(matchRoute({ to: "/login" }));

  return (
    <StudioHeader
      brand={{ name: "Accounts", href: "/" }}
      renderLink={RouterLink}
      settings="/preferences"
      user={
        isSigningIn ? null : (
          <SessionMenu
            onAccount={() => void navigate({ to: "/settings" })}
            signInPage="/login"
          />
        )
      }
    />
  );
}
