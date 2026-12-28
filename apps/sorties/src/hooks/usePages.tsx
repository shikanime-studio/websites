import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { CalendarIcon, Camera } from "../components/icons";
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
          icon: <CalendarIcon aria-hidden />,
          active: pathname === "/",
        },
        {
          href: "/profile",
          label: t("nav.profile"),
          icon: <Camera aria-hidden />,
          active: pathname === "/profile",
        },
      ]
    : [];
}
