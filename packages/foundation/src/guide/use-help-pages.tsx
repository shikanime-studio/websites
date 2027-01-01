import type { StudioMorePage } from "@shikanime-studio/design";
import { GuideIcon, NewIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useRouterState } from "@tanstack/react-router";
import { WhatsNewAddress } from "../whats-new/change";
import { GuideAddress } from "./address";

/**
 * The guide and what is new, the last of an app's pages in the header. They are
 * there for everyone, also for who isn't signed in yet.
 */
export function useHelpPages(): readonly StudioMorePage[] {
  const words = useStudioWords();
  const open = useRouterState({ select: ({ location }) => location.pathname });
  return [
    {
      href: GuideAddress,
      label: words.guide,
      purpose: words.guidePurpose,
      icon: <GuideIcon />,
      active: open === GuideAddress || open.startsWith(`${GuideAddress}/`),
    },
    {
      href: WhatsNewAddress,
      label: words.whatsNew,
      purpose: words.whatsNewPurpose,
      icon: <NewIcon />,
      active: open === WhatsNewAddress,
    },
  ];
}
