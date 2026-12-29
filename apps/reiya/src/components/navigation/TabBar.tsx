import type { LucideIcon } from "lucide-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useRouterState } from "@tanstack/react-router";
import { Compass, Heart } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Reiya's pages on a phone, in place of the header's links. */
export function TabBar() {
  const t = useWords();
  const session = useStudioUser();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const tab = (href: string, label: string, Icon: LucideIcon) => ({
    href,
    label,
    icon: <Icon aria-hidden />,
    active: pathname.startsWith(href),
  });

  return (
    <StudioTabBar
      home={{ href: "/", active: pathname === "/" }}
      label={t("nav.phone")}
      renderLink={(props) => <RouterLink {...props} />}
      tabs={[
        tab("/explore", t("nav.explore"), Compass),
        ...(session ? [tab("/following", t("nav.following"), Heart)] : []),
      ]}
    />
  );
}
