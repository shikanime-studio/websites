import type { StudioPathLevel } from "@shikanime-studio/design";
import type { ReactNode } from "react";
import { StudioSettings } from "@shikanime-studio/design/settings";
import { NewsSettings } from "../news/NewsSettings";

/**
 * The settings page of an app that people sign in to: what every app shares,
 * then the app's own groups.
 */
export function AppSettings({
  above,
  accountsSite,
  children,
  device,
}: {
  /** The way back. Fade leaves it out, and draws a longer one. */
  above?: readonly StudioPathLevel[];
  accountsSite: string;
  children?: ReactNode;
  /** Accounts' own switch for this device. Other apps lead there. */
  device?: ReactNode;
}) {
  return (
    <StudioSettings {...(above ? { above } : {})}>
      <NewsSettings accountsSite={accountsSite} device={device} />
      {children}
    </StudioSettings>
  );
}
