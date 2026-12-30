import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { FolderClosed } from "lucide-react";
import { useWords } from "../i18n/messages";

const DrivePages = /^\/(?:drive|projects)(?:\/|$)/;

/**
 * The first page and the others, in the header and under the thumb. The way to
 * the drive is greyed until someone is signed in: anyone can have one.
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
      href: "/drive",
      label: t("nav.drive"),
      icon: <FolderClosed aria-hidden />,
      disabledMessage: user ? undefined : words.signInFirst,
      active: DrivePages.test(pathname),
    },
  ];
  return {
    home: { href: "/", active: pathname === "/" },
    pages,
  };
}
