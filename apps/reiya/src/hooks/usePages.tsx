import type { LucideIcon } from "lucide-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { Compass, Heart } from "lucide-react";
import { useWords } from "../i18n/messages";

/**
 * Home and the other pages: the header, and a phone's tabs. What they follow is
 * greyed until someone is signed in.
 */
export function usePages() {
  const t = useWords();
  const user = useStudioUser();
  const words = useStudioWords();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const page = (href: string, label: string, Icon: LucideIcon) => ({
    href,
    label,
    icon: <Icon aria-hidden />,
    active: pathname.startsWith(href),
  });
  return {
    home: { href: "/", active: pathname === "/" },
    pages: [
      page("/explore", t("nav.explore"), Compass),
      {
        ...page("/following", t("nav.following"), Heart),
        disabledMessage: user ? undefined : words.signInFirst,
      },
    ],
  };
}
