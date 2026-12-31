import type { StudioMorePage } from "@shikanime-studio/design";
import { useRouterState } from "@tanstack/react-router";
import { Blocks } from "lucide-react";
import { useWords } from "../../i18n/messages";

const Modules = "/modules";

/** The way to the modules, from every page of Fade. */
export function useModulesLink(search: string): StudioMorePage {
  const t = useWords();
  const open = useRouterState({ select: ({ location }) => location.pathname });
  return {
    href: `${Modules}${search}`,
    label: t("plugins"),
    purpose: t("plugins.purpose"),
    icon: <Blocks aria-hidden />,
    active: open === Modules || open.startsWith(`${Modules}/`),
  };
}
