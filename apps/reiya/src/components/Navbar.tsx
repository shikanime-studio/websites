import { Avatar } from "@astryxdesign/core/Avatar";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { authClient } from "../lib/auth-client";
import { sessionAtom } from "../rpc/client";
import { SearchField } from "./SearchField";
import { SignInButton } from "./SignInButton";

/** Reiya's slice of the shared header: a search field, a menu and the
 *  studio identity. Everything structural comes from the design package. */
export function Navbar() {
  const session = getOrElse(useAtomValue(sessionAtom), () => null);
  const navigate = useNavigate();
  const toast = useToast();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const signOut = () => {
    authClient
      .signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.href = "/";
          },
        },
      })
      .catch(() => {
        toast({ body: "Failed to sign out", type: "error" });
      });
  };

  const moreItems = [
    {
      label: "Privacy notices",
      onClick: () => void navigate({ to: "/privacy-notices" }),
    },
  ];

  return (
    <StudioHeader
      actions={
        // On a phone the tabs lead to all of this.
        <div className="hidden items-center gap-1.5 md:flex">
          <DropdownMenu
            alignment="end"
            button={{ label: "More", variant: "ghost", size: "sm" }}
            items={moreItems}
          />

          {session ? (
            <DropdownMenu
              alignment="end"
              button={{
                label: session?.name ?? "Your account",
                variant: "ghost",
                size: "sm",
                icon: (
                  <Avatar
                    name={session?.name ?? session?.email ?? "You"}
                    size="sm"
                    src={session?.image ?? ""}
                  />
                ),
              }}
              items={[
                {
                  label: session?.name ?? "Your account",
                  description: session?.email ?? undefined,
                  onClick: () => void navigate({ to: "/user" }),
                },
                { type: "divider" },
                { label: "Sign out", onClick: signOut },
              ]}
            />
          ) : (
            <SignInButton />
          )}
        </div>
      }
      brand={{
        name: "Reiya",
        href: "/",
      }}
      center={
        <div className="w-full max-w-xs">
          <SearchField size="sm" />
        </div>
      }
      links={[
        {
          href: "/explore",
          label: "Explore",
          active: pathname.startsWith("/explore"),
        },
        ...(session
          ? [
              {
                href: "/following",
                label: "Following",
                active: pathname.startsWith("/following"),
              },
            ]
          : []),
      ]}
      renderLink={({ href, className, children, ...rest }) => (
        <Link className={className} to={href} {...rest}>
          {children}
        </Link>
      )}
    />
  );
}
