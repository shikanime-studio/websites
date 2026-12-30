import type { StudioPathLevel } from "@shikanime-studio/design";
import type { StudioSettingsEntry } from "@shikanime-studio/design/settings";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { ReactNode } from "react";
import type { NameOfTool } from "../assistant/AssistantSettings";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import {
  AssistantIcon,
  BellIcon,
  GuideIcon,
  NewIcon,
} from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSettings } from "@shikanime-studio/design/settings";
import { AssistantSection } from "../../assistant/section";
import { GuideAddress } from "../../guide/guide";
import { WhatsNewAddress } from "../../whats-new/change";
import { AssistantSettings } from "../assistant/AssistantSettings";
import { NewsSettings } from "../news/NewsSettings";

/** What an app says of the assistants that can use it. */
export interface AssistantOfApp {
  /** What one gets to know, and can't do, before anybody connects it. */
  readonly why: string;
  readonly nameOfTool: NameOfTool;
  /** Whether there is nothing that an assistant could change. */
  readonly isLookOnly?: boolean;
}

/**
 * The settings page of an app that people sign in to: what every app shares,
 * then the app's own sections, and where to find help.
 */
export function AppSettings({
  above,
  accountsSite,
  app,
  assistant,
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
  /** Fade leaves it out, where it is a part that can be switched off. */
  assistant?: AssistantOfApp;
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
  const assistants = assistant
    ? [
        {
          id: AssistantSection,
          title: words.assistant,
          hint: words.assistantHint,
          icon: <AssistantIcon />,
          lede: assistant.why,
          content: (
            <AssistantSettings
              isLookOnly={assistant.isLookOnly ?? false}
              nameOfTool={assistant.nameOfTool}
            />
          ),
        },
      ]
    : [];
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
        { title: oneTapApps[app], entries: [...sections, ...assistants] },
        { title: words.help, entries: [guide, whatsNew, ...help] },
      ]}
    />
  );
}
