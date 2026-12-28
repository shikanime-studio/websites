import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { Calendar, Camera } from "lucide-react";
import { useWords } from "../i18n/messages";

/** The pages of who is signed in, in the header and under the thumb. */
export function usePages() {
  const t = useWords();
  const user = useStudioUser();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  return user
    ? [
        {
          href: "/",
          label: t("nav.sorties"),
          icon: <Calendar aria-hidden size={20} />,
          active: pathname === "/",
        },
        {
          href: "/profile",
          label: t("nav.profile"),
          icon: <Camera aria-hidden size={20} />,
          active: pathname === "/profile",
        },
      ]
    : [];
}
