import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useRouterState } from "@tanstack/react-router";
import {
  AppWindow,
  CircleUserRound,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useWords } from "../i18n/messages";
import { may } from "../lib/roles";
import { useRole } from "./useRole";

/** The pages of who is signed in, in the header and under the thumb. */
export function usePages() {
  const t = useWords();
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
  const isSecurity = isAt("/settings/security");
  return user
    ? [
        {
          href: "/settings",
          label: t("nav.profile"),
          icon: <CircleUserRound aria-hidden />,
          active:
            isAt("/settings") &&
            !isSecurity &&
            !more.some(({ active }) => active),
        },
        {
          href: "/settings/security",
          label: t("nav.security"),
          icon: <ShieldCheck aria-hidden />,
          active: isSecurity,
        },
        ...more,
      ]
    : [];
}
