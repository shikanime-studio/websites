import type { StudioHeaderLink } from "@shikanime-studio/design";
import type { ReactNode } from "react";
import { GuideIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useRouterState } from "@tanstack/react-router";
import { WhatsNewAddress } from "../whats-new/change";
import { GuideAddress } from "./guide";

/**
 * The way to the guide, the last of an app's pages in the header and under the
 * thumb. It is there for everyone, also for who isn't signed in yet.
 */
export function useGuideTab(): StudioHeaderLink & { icon: ReactNode } {
  const words = useStudioWords();
  const active = useRouterState({
    select: ({ location: { pathname } }) =>
      [GuideAddress, WhatsNewAddress].includes(pathname) ||
      pathname.startsWith(`${GuideAddress}/`),
  });
  return {
    href: GuideAddress,
    label: words.guide,
    icon: <GuideIcon />,
    active,
  };
}
