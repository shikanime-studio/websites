import type {
  StudioHeaderProps,
  StudioHome,
  StudioMorePage,
} from "@shikanime-studio/design";
import type { SiteName } from "@shikanime-studio/sdk/site";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useHelpPages } from "../../guide/use-help-pages";
import { AssistantButton } from "../assistant/AssistantButton";
import { Attention } from "../attention/Attention";
import { SessionMenu } from "../auth/SessionMenu";
import { NewsBell } from "../news/NewsBell";

export interface AppHeaderProps extends Pick<
  StudioHeaderProps,
  "actions" | "center" | "links"
> {
  accountsSite: string;
  app: SiteName;
  /** The app's first page, and whether it is open. */
  home: StudioHome;
  /** The app's own pages before the guide, which aren't under the thumb. */
  more?: readonly StudioMorePage[];
  /** Opens their account, in Accounts itself. */
  onAccount?: () => void;
  settings?: string;
  /** Where they sign in, when the app has a page for it. Null when on it. */
  signInPage?: string | null;
}

/**
 * The header of every app that people sign in to. The bell, the settings and
 * the user are always there and always the same: an app only says what its own
 * pages and keys are. The guide and what is new come after those, and not under
 * the thumb: on a phone they are behind the app's name.
 */
export function AppHeader({
  accountsSite,
  actions,
  app,
  home,
  links = [],
  more = [],
  onAccount,
  settings = "/settings",
  signInPage,
  ...own
}: AppHeaderProps) {
  const help = useHelpPages();
  return (
    <StudioHeader
      {...own}
      actions={
        <>
          {actions}
          <AssistantButton settings={settings} />
        </>
      }
      attention={<Attention />}
      brand={{ name: oneTapApps[app], ...home }}
      links={links}
      more={[...more, ...help]}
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
