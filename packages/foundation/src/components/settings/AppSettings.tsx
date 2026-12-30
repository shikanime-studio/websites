import type { StudioPathLevel } from "@shikanime-studio/design";
import type { StudioSettingsEntry } from "@shikanime-studio/design/settings";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { ReactNode } from "react";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { BellIcon, GuideIcon, NewIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSettings } from "@shikanime-studio/design/settings";
import { GuideAddress } from "../../guide/guide";
import { WhatsNewAddress } from "../../whats-new/change";
import { NewsSettings } from "../news/NewsSettings";

/**
 * The settings page of an app that people sign in to: what every app shares,
 * then the app's own sections, and where to find help.
 */
export function AppSettings({
  above,
  accountsSite,
  app,
  help = [],
  ownNews,
  search = "",
  sections = [],
}: {
  /** The way back. Fade leaves it out, and draws a longer one. */
  above?: readonly StudioPathLevel[];
  accountsSite: string;
  /** Whose settings they are. */
  app: SiteName;
  /** More that helps, after the guide and what is new. */
  help?: readonly StudioSettingsEntry[];
  /** Accounts' own switches for where news comes. Other apps lead there. */
  ownNews?: ReactNode;
  /** Of the address, for the help to lead back to where one was. */
  search?: string;
  /** What only this app has. */
  sections?: readonly StudioSettingsEntry[];
}) {
  const words = useStudioWords();
  const guide = {
    id: "guide",
    title: words.guide,
    hint: words.guideHint,
    icon: <GuideIcon />,
    href: `${GuideAddress}${search}`,
  };
  const whatsNew = {
    id: "whats-new",
    title: words.whatsNew,
    hint: words.whatsNewHint,
    icon: <NewIcon />,
    href: `${WhatsNewAddress}${search}`,
  };
  return (
    <StudioSettings
      {...(above ? { above } : {})}
      everywhere={[
        {
          id: "notifications",
          title: words.news,
          hint: words.newsHint,
          icon: <BellIcon />,
          lede: words.newsEverywhere,
          content: <NewsSettings accountsSite={accountsSite} own={ownNews} />,
        },
      ]}
      lists={[
        { title: oneTapApps[app], entries: sections },
        { title: words.help, entries: [guide, whatsNew, ...help] },
      ]}
    />
  );
}
