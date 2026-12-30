import type { StudioHeaderProps } from "@shikanime-studio/design";
import type { SiteName } from "../../site";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { oneTapApps } from "../../one-tap";
import { SessionMenu } from "../auth/SessionMenu";
import { NewsBell } from "../news/NewsBell";

export interface AppHeaderProps extends Pick<
  StudioHeaderProps,
  "actions" | "center" | "links"
> {
  accountsSite: string;
  app: SiteName;
  /** The app's first page, and whether it is open. */
  home: { href: string; active: boolean };
  /** Opens their account, in Accounts itself. */
  onAccount?: () => void;
  settings?: string;
  /** Where they sign in, when the app has a page for it. Null when on it. */
  signInPage?: string | null;
}

/**
 * The header of every app that people sign in to. The bell, the settings and
 * the user are always there and always the same: an app only says what its own
 * pages and keys are.
 */
export function AppHeader({
  accountsSite,
  app,
  home,
  onAccount,
  settings = "/settings",
  signInPage,
  ...own
}: AppHeaderProps) {
  return (
    <StudioHeader
      {...own}
      brand={{ name: oneTapApps[app], ...home }}
      news={
        <NewsBell
          accountsSite={accountsSite}
          app={app}
          signInPage={signInPage}
        />
      }
      renderLink={RouterLink}
      settings={settings}
      user={
        <SessionMenu
          signInPage={signInPage}
          {...(onAccount ? { onAccount } : {})}
        />
      }
    />
  );
}
