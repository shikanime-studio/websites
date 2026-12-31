import type { ReactNode } from "react";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useStudioWords } from "../../i18n/words";
import { HomeIcon } from "../icons/HomeIcon";
import { StudioMark } from "../icons/StudioMark";
import { SettingsKey } from "../settings/SettingsKey";
import { browserLink } from "./browser-link";
import { PageLink } from "./PageLink";
import { StudioApps } from "./StudioApps";
import { StudioMoreLink } from "./StudioMoreLink";
import { StudioSearchKey } from "./StudioSearchKey";
import { StudioSearchLine } from "./StudioSearchLine";
import { StudioSkip } from "./StudioSkip";

/** The first page of an app. It is called Home where the app gives no name. */
export interface StudioHome {
  href: string;
  /** Whether that page is open. */
  active: boolean;
  /** What the app's first page is, such as its projects. */
  label?: string;
  icon?: ReactNode;
}

export interface StudioHeaderLink {
  href: string;
  label: string;
  /** Stands in for the label where the bar is too narrow for words. */
  icon: ReactNode;
  active?: boolean;
  /** Why it leads nowhere for now, which greys it. */
  disabledMessage?: string | undefined;
}

/** A page that isn't opened every day, such as the guide. */
export interface StudioMorePage extends StudioHeaderLink {
  /** What it is for, in two or three words. */
  purpose: string;
}

const isMorePage = (
  page: StudioHeaderLink | StudioMorePage,
): page is StudioMorePage => "purpose" in page;

/** How the search of the app is opened. */
export interface StudioSearch {
  onOpen: () => void;
  /** The keys that open it too, as they are called on this device. */
  keys?: string | undefined;
}

/** Lets each app keep its own router for internal navigation. */
export interface RenderLinkProps {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page";
  target?: string;
  rel?: string;
}

export type RenderLink = (props: RenderLinkProps) => ReactNode;

export interface StudioHeaderProps {
  /** The app, and its first page behind the logo and the first tab. */
  brand: StudioHome & { name: string };
  /**
   * The app's other pages, after Home. One with a `purpose` is behind the app's
   * name too, as those of `more` are.
   */
  links?: readonly (StudioHeaderLink | StudioMorePage)[];
  /** The last pages. Where there are no tabs they are behind the app's name. */
  more?: readonly StudioMorePage[];
  /** Sits between the links and the actions: search, status, a picker. */
  center?: ReactNode;
  /** The app's own keys, such as an editor's tools. */
  actions?: ReactNode;
  /** The warning sign, there only while something is wrong. */
  attention?: ReactNode;
  /**
   * Opens the search of the app. It has a key of its own, and on a phone it is
   * behind the app's name.
   */
  search?: StudioSearch;
  /** The bell, in an app that people sign in to. */
  news?: ReactNode;
  /** Puts the app on the device, in what the key of the settings opens. */
  install?: ReactNode;
  /** The address of the app's `StudioSettings`, in what its key opens. */
  settings?: string;
  /** A `StudioUserMenu`, in an app that people sign in to. */
  user?: ReactNode;
  /** Stands in for `links` on a phone. */
  menu?: ReactNode;
  renderLink?: RenderLink;
}

/** Where `parts.css` leaves out the words of the tabs that have an icon. */
const IconsOnly = "(max-width: 1239.98px)";

/**
 * The bar on top of every app, in one order: the app's logo, which leads to
 * its first page, the app's name, which opens the list of apps, Home and the
 * app's other pages, then the keys in groups: what the app itself needs, what
 * every app has, and the user in the corner.
 */
export function StudioHeader({
  brand,
  links = [],
  more = [],
  center,
  search,
  menu,
  renderLink = browserLink,
  ...keys
}: StudioHeaderProps) {
  const words = useStudioWords();
  const home = {
    icon: <HomeIcon />,
    ...brand,
    label: brand.label ?? words.home,
  };
  return (
    <header className="studio-header">
      <StudioSkip />
      <div className="studio-shell studio-header__bar">
        <Brand
          home={home}
          pages={[...links.filter(isMorePage), ...more]}
          renderLink={renderLink}
          search={search}
        />
        <HeaderLinks
          label={brand.name}
          links={[home, ...links, ...more]}
          renderLink={renderLink}
        />
        {menu ? <div className="studio-header__menu">{menu}</div> : null}
        {center ? <div className="studio-header__center">{center}</div> : null}
        <HeaderKeys {...keys} renderLink={renderLink} search={search} />
      </div>
    </header>
  );
}

/** The logo, which leads home, and the name, with the pages behind it. */
function Brand({
  home,
  pages,
  renderLink,
  search,
}: {
  home: StudioHeaderLink & { name: string };
  pages: readonly StudioMorePage[];
  renderLink: RenderLink;
  search: StudioSearch | undefined;
}) {
  return (
    <div className="studio-brand">
      <Tooltip content={home.label}>
        {renderLink({
          href: home.href,
          className: "studio-brand__home",
          children: <StudioMark app={home.name} size={24} />,
          "aria-label": home.name,
        })}
      </Tooltip>
      <StudioApps current={home.name}>
        {search || pages.length > 0 ? (
          <>
            {search ? <StudioSearchLine {...search} /> : null}
            {pages.map((page) => (
              <StudioMoreLink
                key={page.href}
                page={page}
                renderLink={renderLink}
              />
            ))}
          </>
        ) : null}
      </StudioApps>
    </div>
  );
}

function HeaderLinks({
  label,
  links,
  renderLink,
}: {
  label: string;
  links: readonly StudioHeaderLink[];
  renderLink: RenderLink;
}) {
  const isNarrow = useMediaQuery(IconsOnly);
  return (
    <nav aria-label={label} className="studio-header__links">
      {links.map((link) => (
        <HeaderLink
          isNarrow={isNarrow}
          key={link.href}
          link={link}
          renderLink={renderLink}
        />
      ))}
    </nav>
  );
}

function HeaderLink({
  isNarrow,
  link,
  renderLink,
}: {
  isNarrow: boolean;
  link: StudioHeaderLink;
  renderLink: RenderLink;
}) {
  const page = (
    <PageLink className="studio-nav-link" link={link} renderLink={renderLink}>
      {link.icon}
      <span className="studio-nav-link__label">{link.label}</span>
    </PageLink>
  );
  // One that is grey has a bubble of its own.
  return link.disabledMessage === undefined ? (
    <Tooltip content={link.label} isEnabled={isNarrow}>
      {page}
    </Tooltip>
  ) : (
    page
  );
}

/** The app's own keys, those that every app has, and the user. */
function HeaderKeys({
  actions,
  attention,
  install,
  news,
  settings,
  user,
  renderLink,
  search,
}: Pick<
  StudioHeaderProps,
  "actions" | "attention" | "install" | "news" | "settings" | "user"
> & { renderLink: RenderLink; search: StudioSearch | undefined }) {
  return (
    <div className="studio-header__actions">
      <div className="studio-header__own">{actions}</div>
      <div className="studio-header__group">
        {attention ? <div className="studio-attention">{attention}</div> : null}
        {search ? <StudioSearchKey {...search} /> : null}
        {news}
        <SettingsKey
          href={settings}
          install={install}
          renderLink={renderLink}
        />
      </div>
      {user ? <div className="studio-header__user">{user}</div> : null}
    </div>
  );
}
