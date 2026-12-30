import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useGuideTab } from "@shikanime-studio/app/guide/tab";
import { useRouterState } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useWords } from "../i18n/messages";

/**
 * Home, the pages of who is signed in, and the guide: the header, and a phone's
 * tabs.
 */
export function usePages() {
  const t = useWords();
  const user = useStudioUser();
  const guide = useGuideTab();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const pages = user
    ? [
        {
          href: "/profile",
          label: t("nav.profile"),
          icon: <Camera aria-hidden size={20} />,
          active: pathname === "/profile",
        },
      ]
    : [];
  return {
    home: { href: "/", active: pathname === "/" },
    pages: [...pages, guide],
  };
}
