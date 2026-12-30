import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useRouterState } from "@tanstack/react-router";
import {
  AppWindow,
  CircleUserRound,
  FolderClosed,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useWords } from "../i18n/messages";
import { may } from "../lib/roles";
import { useRole } from "./useRole";

/**
 * Home and the pages of an account, which are greyed until someone is signed in:
 * the header, and a phone's tabs.
 */
export function usePages() {
  const t = useWords();
  const words = useStudioWords();
  const user = useStudioUser();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const role = useRole();
  const isAt = (page: string) => pathname.startsWith(page);
  // For those whose role opens them. They are not a part of the others' account.
  const more = [
    {
      href: "/settings/apps",
      label: t("nav.apps"),
      icon: <AppWindow aria-hidden />,
      active: isAt("/settings/apps"),
      isOpen: may(role, "app", "list"),
    },
    {
      href: "/settings/people",
      label: t("nav.people"),
      icon: <UsersRound aria-hidden />,
      active: isAt("/settings/people"),
      isOpen: may(role, "user", "list"),
    },
  ].flatMap(({ isOpen, ...page }) => (isOpen ? [page] : []));
  const own = [
    {
      href: "/settings/profile",
      label: t("nav.profile"),
      icon: <CircleUserRound aria-hidden />,
      active: isAt("/settings/profile"),
    },
    {
      href: "/settings/projects",
      label: t("projects"),
      icon: <FolderClosed aria-hidden />,
      active: isAt("/settings/projects"),
    },
    {
      href: "/settings/security",
      label: t("nav.security"),
      icon: <ShieldCheck aria-hidden />,
      active: isAt("/settings/security"),
    },
  ].map((page) => ({
    ...page,
    disabledMessage: user ? undefined : words.signInFirst,
  }));
  // Signed out, it says what an account is for.
  const home = user ? "/settings" : "/";
  return {
    home: { href: home, active: pathname === home },
    pages: [...own, ...(user ? more : [])],
  };
}
