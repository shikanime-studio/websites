import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useRouterState } from "@tanstack/react-router";
import { FolderClosed, LayoutGrid, Trash2 } from "lucide-react";
import { useWords } from "../i18n/messages";

const FilePages = /^\/(?:$|folders(?:\/|$))/;

/**
 * The folders, which are the first page, the apps and the bin. They are the same on
 * every page, and greyed for who has to sign in first.
 */
export function usePages() {
  const t = useWords();
  const words = useStudioWords();
  const user = useStudioUser();
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  return {
    home: {
      href: "/",
      label: t("nav.files"),
      icon: <FolderClosed aria-hidden />,
      active: FilePages.test(pathname),
    },
    pages: [
      {
        href: "/apps",
        label: t("nav.apps"),
        icon: <LayoutGrid aria-hidden />,
        active: pathname === "/apps",
        disabledMessage: user ? undefined : words.signInFirst,
      },
      {
        href: "/bin",
        label: t("nav.bin"),
        icon: <Trash2 aria-hidden />,
        active: pathname === "/bin",
        disabledMessage: user ? undefined : words.signInFirst,
      },
    ],
  };
}
