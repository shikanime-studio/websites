import type { StudioPathLevel } from "@shikanime-studio/design";
import type { ReactNode } from "react";
import { StudioSettings } from "@shikanime-studio/design/settings";
import { NewsSettings } from "../news/NewsSettings";
import { HelpSettings } from "./HelpSettings";

/**
 * The settings page of an app that people sign in to: what every app shares,
 * then the app's own groups, then help.
 */
export function AppSettings({
  above,
  accountsSite,
  children,
  ownNews,
}: {
  /** The way back. Fade leaves it out, and draws a longer one. */
  above?: readonly StudioPathLevel[];
  accountsSite: string;
  children?: ReactNode;
  /** Accounts' own switches for where news comes. Other apps lead there. */
  ownNews?: ReactNode;
}) {
  return (
    <StudioSettings {...(above ? { above } : {})}>
      <NewsSettings accountsSite={accountsSite} own={ownNews} />
      {children}
      <HelpSettings />
    </StudioSettings>
  );
}
