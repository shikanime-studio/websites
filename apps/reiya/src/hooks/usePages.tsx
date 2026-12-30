import type { LucideIcon } from "lucide-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useGuideTab } from "@shikanime-studio/app/guide/tab";
import { useRouterState } from "@tanstack/react-router";
import { Compass, Heart } from "lucide-react";
import { useWords } from "../i18n/messages";

/** Home and the other pages: the header, and a phone's tabs. */
export function usePages() {
  const t = useWords();
  const user = useStudioUser();
  const guide = useGuideTab();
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
      ...(user ? [page("/following", t("nav.following"), Heart)] : []),
      guide,
    ],
  };
}
