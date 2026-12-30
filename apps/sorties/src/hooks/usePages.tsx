import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useWords } from "../i18n/messages";

/**
 * Home and the other pages: the header, and a phone's tabs. Those of an account
 * are greyed until someone is signed in.
 */
export function usePages() {
  const t = useWords();
  const words = useStudioWords();
  const user = useStudioUser();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const pages = [
    {
      href: "/profile",
      label: t("nav.profile"),
      icon: <Camera aria-hidden size={20} />,
      disabledMessage: user ? undefined : words.signInFirst,
      active: pathname === "/profile",
    },
  ];
  return {
    home: { href: "/", active: pathname === "/" },
    pages,
  };
}
