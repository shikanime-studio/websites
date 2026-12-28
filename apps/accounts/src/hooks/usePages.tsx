import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { CircleUserRound, ShieldCheck } from "lucide-react";
import { useWords } from "../i18n/messages";

/** The pages of who is signed in, in the header and under the thumb. */
export function usePages() {
  const t = useWords();
  const user = useStudioUser();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const isSecurity = pathname.startsWith("/settings/security");
  return user
    ? [
        {
          href: "/settings",
          label: t("nav.profile"),
          icon: <CircleUserRound aria-hidden />,
          active: pathname.startsWith("/settings") && !isSecurity,
        },
        {
          href: "/settings/security",
          label: t("nav.security"),
          icon: <ShieldCheck aria-hidden />,
          active: isSecurity,
        },
      ]
    : [];
}
