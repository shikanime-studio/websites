import type { StudioPathLevel } from "@shikanime-studio/design";
import type { StudioSettingsEntry } from "@shikanime-studio/design/settings";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { ReactNode } from "react";
import type { NameOfTool } from "../assistant/AssistantSettings";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { AssistantIcon, BellIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSettings } from "@shikanime-studio/design/settings";
import { AssistantSection } from "../../assistant/section";
import { AssistantSettings } from "../assistant/AssistantSettings";
import { NewsSettings } from "../news/NewsSettings";

/** What an app says of the assistants that can use it. */
export interface AssistantOfApp {
  /** What one gets to know, and can't do, before anybody connects it. */
  readonly why: string;
  /** Where the app is, which is where assistants find it. */
  readonly site: string;
  readonly nameOfTool: NameOfTool;
  /** Whether there is nothing that an assistant could change. */
  readonly isLookOnly?: boolean;
}

const assistantEntry = (
  { why, site, nameOfTool, isLookOnly = false }: AssistantOfApp,
  { title, accountsSite }: { title: string; accountsSite: string },
): StudioSettingsEntry => ({
  id: AssistantSection,
  title,
  icon: <AssistantIcon />,
  lede: why,
  content: (
    <AssistantSettings {...{ accountsSite, isLookOnly, nameOfTool, site }} />
  ),
});

/**
 * The settings page of an app that people sign in to: what every app shares,
 * then the app's own sections. Each opens settings right there. The guide and
 * what is new are in the header.
 */
export function AppSettings({
  above,
  accountsSite,
  app,
  assistant,
  ownDevice,
  sections = [],
}: {
  /** The way back. Fade leaves it out, and draws a longer one. */
  above?: readonly StudioPathLevel[];
  accountsSite: string;
  /** Whose settings they are. */
  app: SiteName;
  /** Fade leaves it out, where it is a part that can be switched off. */
  assistant?: AssistantOfApp;
  /** Accounts' own switch for this device. Other apps open a window of it. */
  ownDevice?: ReactNode;
  /** What only this app has. */
  sections?: readonly StudioSettingsEntry[];
}) {
  const words = useStudioWords();
  const assistants = assistant
    ? [assistantEntry(assistant, { title: words.assistant, accountsSite })]
    : [];
  return (
    <StudioSettings
      {...(above ? { above } : {})}
      everywhere={[
        {
          id: "notifications",
          title: words.news,
          icon: <BellIcon />,
          content: (
            <NewsSettings accountsSite={accountsSite} ownDevice={ownDevice} />
          ),
        },
      ]}
      lists={[
        { title: oneTapApps[app], entries: [...sections, ...assistants] },
      ]}
    />
  );
}
