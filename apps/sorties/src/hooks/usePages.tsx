import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useWords } from "../i18n/messages";

/** Home and the pages of who is signed in: the header, and a phone's tabs. */
export function usePages() {
  const t = useWords();
  const user = useStudioUser();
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
  return { home: { href: "/", active: pathname === "/" }, pages };
}
