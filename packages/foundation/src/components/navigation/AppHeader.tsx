import type { StudioHeaderProps, StudioHome } from "@shikanime-studio/design";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { Searched } from "../../search/search";
import type { SearchHotkey } from "../../search/use-open-search";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useHelpPages } from "../../guide/use-help-pages";
import { useOpenSearch } from "../../search/use-open-search";
import { AssistantButton } from "../assistant/AssistantButton";
import { Attention } from "../attention/Attention";
import { SessionMenu } from "../auth/SessionMenu";
import { InstallChoice } from "../install/InstallChoice";
import { InstallInvitation } from "../install/InstallInvitation";
import { NewsBell } from "../news/NewsBell";
import { AppSearch } from "../search/AppSearch";

export interface AppHeaderProps extends Pick<
  StudioHeaderProps,
  "actions" | "center" | "links"
> {
  accountsSite: string;
  app: SiteName;
  /** The app's first page, and whether it is open. */
  home: StudioHome;
  /**
   * Who comes back is invited to install the app, unless this is `never`: in an
   * app that nobody opens for long.
   */
  invitesToInstall?: "onceBack" | "never";
  /** Opens their account, in Accounts itself. */
  onAccount?: () => void;
  /** What the search finds here, with the pages and settings of every app. */
  searched?: Searched;
  /** The keys of the search, for an app where they can be changed. */
  searchHotkey?: SearchHotkey;
  /** What the search can be asked for, when it is more than names. */
  searchHint?: string;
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
  invitesToInstall = "onceBack",
  links = [],
  onAccount,
  searched,
  searchHotkey,
  searchHint,
  settings = "/settings",
  signInPage,
  ...own
}: AppHeaderProps) {
  const help = useHelpPages();
  const search = useOpenSearch(searchHotkey);
  return (
    <>
      <AppSearch
        app={oneTapApps[app]}
        hint={searchHint}
        home={home}
        pages={[...links, ...help]}
        searched={searched}
        settings={settings}
      />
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
        install={<InstallChoice app={oneTapApps[app]} />}
        links={links}
        more={help}
        news={
          <NewsBell
            accountsSite={accountsSite}
            app={app}
            signInPage={signInPage}
          />
        }
        renderLink={RouterLink}
        search={search}
        settings={settings}
        user={
          <SessionMenu
            signInPage={signInPage}
            {...(onAccount ? { onAccount } : {})}
          />
        }
      />
      {/* Nowhere else, so that it never lies over what someone works on. */}
      {home.active && invitesToInstall === "onceBack" && (
        <InstallInvitation app={oneTapApps[app]} />
      )}
    </>
  );
}
