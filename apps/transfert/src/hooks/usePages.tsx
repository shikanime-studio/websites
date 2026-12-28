import { useAtomValue } from "@effect/atom-react";
import { useRouterState } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { FolderClosed } from "lucide-react";
import { useWords } from "../i18n/messages";
import { projectsAtom, usageAtom } from "../lib/drive/drive-atoms";

const DrivePages = /^\/(?:drive|projects)(?:\/|$)/;

/**
 * The first page and the others, in the header and under the thumb. The way to
 * the drive is only shown to who has one or shares a project, and without it
 * there is one page.
 */
export function usePages() {
  const t = useWords();
  const projects = AsyncResult.getOrElse(useAtomValue(projectsAtom), () => []);
  const hasDrive =
    AsyncResult.isSuccess(useAtomValue(usageAtom)) || projects.length > 0;
  const pathname = useRouterState({
    select: ({ location }) => location.pathname,
  });
  const pages = hasDrive
    ? [
        {
          href: "/drive",
          label: t("nav.drive"),
          icon: <FolderClosed aria-hidden />,
          active: DrivePages.test(pathname),
        },
      ]
    : [];
  return { home: { href: "/", active: pathname === "/" }, pages };
}
