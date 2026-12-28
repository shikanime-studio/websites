import { useAtomValue } from "@effect/atom-react";
import { useRouterState } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { FolderClosed, Send } from "lucide-react";
import { useWords } from "../i18n/messages";
import { usageAtom } from "../lib/drive/drive-atoms";

/**
 * The pages, in the header and under the thumb. The way to the drive is only
 * shown to who has one, and without it there is one page.
 */
export function usePages() {
  const t = useWords();
  const hasDrive = AsyncResult.isSuccess(useAtomValue(usageAtom));
  const isDrive = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/drive"),
  });
  return hasDrive
    ? [
        {
          href: "/",
          label: t("nav.send"),
          icon: <Send aria-hidden />,
          active: !isDrive,
        },
        {
          href: "/drive",
          label: t("nav.drive"),
          icon: <FolderClosed aria-hidden />,
          active: isDrive,
        },
      ]
    : [];
}
