import { useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { usageAtom } from "../lib/drive-atoms";

/** The way to the drive is only shown to who has one. */
export function Navbar() {
  const hasDrive = AsyncResult.isSuccess(useAtomValue(usageAtom));
  const isDrive = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/drive"),
  });
  const links = [
    { href: "/", label: "Send", active: !isDrive },
    { href: "/drive", label: "Drive", active: isDrive },
  ];
  return (
    <StudioHeader
      brand={{ name: "Transfert", href: "/" }}
      links={hasDrive ? links : []}
      // The links are hidden on a phone, where one place to go is enough.
      menu={
        hasDrive
          ? RouterLink({
              className: "studio-nav-link",
              ...(isDrive
                ? { href: "/", children: "Send" }
                : { href: "/drive", children: "Drive" }),
            })
          : null
      }
      renderLink={RouterLink}
    />
  );
}
