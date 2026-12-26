import { Avatar } from "@astryxdesign/core/Avatar";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Menu, Search } from "lucide-react";
import { useState } from "react";
import { authClient } from "../lib/auth-client";
import { sessionAtom } from "../rpc/client";
import { SignInButton } from "./SignInButton";

/** Reiya's slice of the shared header: a search field, two menus and the
 *  studio identity. Everything structural comes from the design package. */
export function Navbar() {
  const session = getOrElse(useAtomValue(sessionAtom), () => null);
  const navigate = useNavigate();
  const toast = useToast();
  const searched = useRouterState({
    select: ({ location }) => {
      const { q } = location.search as { q?: string | number };
      return q === undefined ? "" : String(q);
    },
  });
  const [query, setQuery] = useState(searched);
  const [shown, setShown] = useState(searched);
  if (searched !== shown) {
    setShown(searched);
    setQuery(searched);
  }
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    void navigate({
      to: "/explore",
      search: trimmed.length > 0 ? { q: trimmed } : {},
    });
  };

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
        <>
          <div className="hidden md:block">
            <DropdownMenu
              alignment="end"
              button={{ label: "More", variant: "ghost", size: "sm" }}
              items={moreItems}
            />
          </div>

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
        </>
      }
      brand={{
        name: "Reiya",
        href: "/",
      }}
      center={
        <form
          action="/explore"
          className="w-full max-w-xs"
          method="get"
          onSubmit={submitSearch}
          role="search"
        >
          <TextInput
            htmlName="q"
            isLabelHidden
            label="Search merch, artists, characters and conventions"
            onChange={setQuery}
            placeholder="Search merch, artists, conventions"
            size="sm"
            startIcon={<Search aria-hidden className="size-4" />}
            value={query}
            width="100%"
          />
        </form>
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
      menu={
        <DropdownMenu
          alignment="end"
          button={{
            label: "Menu",
            variant: "ghost",
            icon: <Menu className="size-4" />,
            isIconOnly: true,
          }}
          items={[
            {
              label: "Explore",
              onClick: () => void navigate({ to: "/explore" }),
            },
            ...(session
              ? [
                  {
                    label: "Following",
                    onClick: () => void navigate({ to: "/following" }),
                  },
                  {
                    label: "Your profile",
                    onClick: () => void navigate({ to: "/user" }),
                  },
                ]
              : []),
            {
              label: "Privacy notices",
              onClick: () => void navigate({ to: "/privacy-notices" }),
            },
          ]}
        />
      }
      renderLink={({ href, className, children, ...rest }) => (
        <Link className={className} to={href} {...rest}>
          {children}
        </Link>
      )}
    />
  );
}
