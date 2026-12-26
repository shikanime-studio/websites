import { useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Compass, Heart, House, UserRound } from "lucide-react";
import { sessionAtom } from "../rpc/client";

/** Reiya's pages on a phone, in place of the header's links. */
export function TabBar() {
  const session = getOrElse(useAtomValue(sessionAtom), () => null);
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const tab = (href: string, label: string, Icon: typeof House) => ({
    href,
    label,
    icon: <Icon aria-hidden />,
    active: href === "/" ? pathname === href : pathname.startsWith(href),
  });

  return (
    <StudioTabBar
      label="Reiya on a phone"
      renderLink={(props) => <RouterLink {...props} />}
      tabs={[
        tab("/", "Home", House),
        tab("/explore", "Explore", Compass),
        ...(session ? [tab("/following", "Following", Heart)] : []),
        tab("/user", "You", UserRound),
      ]}
    />
  );
}
