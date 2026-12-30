import type { ReactNode } from "react";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useStudioWords } from "../../i18n/words";
import { HomeIcon } from "../icons/HomeIcon";
import { Icon } from "../icons/Icon";
import { StudioIconButton } from "../icons/StudioIconButton";
import { StudioMark } from "../icons/StudioMark";
import { StudioApps } from "./StudioApps";
import { StudioGuideLink } from "./StudioGuideLink";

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

const anchor: RenderLink = ({ href, className, children, ...rest }) => (
  <a className={className} href={href} {...rest}>
    {children}
  </a>
);

export interface StudioHeaderProps {
  /** The app, and its first page behind the logo and the first tab. */
  brand: StudioHome & { name: string };
  /** The app's other pages, after Home. */
  links?: StudioHeaderLink[];
  /** The last page, which is in the list of apps where there are no tabs. */
  guide?: StudioHeaderLink;
  /** Sits between the links and the actions: search, status, a picker. */
  center?: ReactNode;
  /** The app's own keys, such as an editor's tools. */
  actions?: ReactNode;
  /** The warning sign, there only while something is wrong. */
  attention?: ReactNode;
  /** The bell, in an app that people sign in to. */
  news?: ReactNode;
  /** The address of the app's `StudioSettings`, on a key before the user. */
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
 * app's other pages, what the app itself needs, the warning sign, the bell, the
 * settings, and the user in the corner.
 */
export function StudioHeader({
  brand,
  links = [],
  guide,
  center,
  actions,
  attention,
  news,
  settings,
  user,
  menu,
  renderLink = anchor,
}: StudioHeaderProps) {
  const words = useStudioWords();
  const isNarrow = useMediaQuery(IconsOnly);
  const { label: homeLabel = words.home, icon: homeIcon = <HomeIcon /> } =
    brand;
  const tabs: StudioHeaderLink[] = [
    { ...brand, label: homeLabel, icon: homeIcon },
    ...links,
    ...(guide ? [guide] : []),
  ];
  return (
    <header className="studio-header">
      <div className="studio-shell studio-header__bar">
        <div className="studio-brand">
          <Tooltip content={homeLabel}>
            {renderLink({
              href: brand.href,
              className: "studio-brand__home",
              children: <StudioMark app={brand.name} size={24} />,
              "aria-label": brand.name,
            })}
          </Tooltip>
          <StudioApps current={brand.name}>
            {guide && (
              <StudioGuideLink
                current={brand.name}
                link={guide}
                renderLink={renderLink}
              />
            )}
          </StudioApps>
        </div>

        <nav aria-label={brand.name} className="studio-header__links">
          {tabs.map((link) => (
            <HeaderLink
              isNarrow={isNarrow}
              key={link.href}
              link={link}
              renderLink={renderLink}
            />
          ))}
        </nav>

        {menu ? <div className="studio-header__menu">{menu}</div> : null}

        {center ? <div className="studio-header__center">{center}</div> : null}

        <div className="studio-header__actions">
          {actions}
          {attention}
          {news}
          {settings ? (
            <StudioIconButton
              href={settings}
              icon={
                <Icon>
                  <path d="M2 4.5h6M12 4.5h2M2 11.5h2M8 11.5h6" />
                  <circle cx="10" cy="4.5" r="2" />
                  <circle cx="6" cy="11.5" r="2" />
                </Icon>
              }
              label={words.settings}
              size="sm"
              variant="ghost"
            />
          ) : null}
          {user ? <div className="studio-header__user">{user}</div> : null}
        </div>
      </div>
    </header>
  );
}

function HeaderLink({
  isNarrow,
  link: { href, label, icon, active, disabledMessage },
  renderLink,
}: {
  isNarrow: boolean;
  link: StudioHeaderLink;
  renderLink: RenderLink;
}) {
  const children = (
    <>
      {icon}
      <span className="studio-nav-link__label">{label}</span>
    </>
  );
  return disabledMessage === undefined ? (
    <Tooltip content={label} isEnabled={isNarrow}>
      {renderLink({
        href,
        className: "studio-nav-link",
        children,
        ...(active ? { "aria-current": "page" as const } : {}),
      })}
    </Tooltip>
  ) : (
    <Tooltip content={`${label}: ${disabledMessage}`}>
      <span
        aria-disabled="true"
        className="studio-nav-link"
        role="link"
        tabIndex={0}
      >
        {children}
      </span>
    </Tooltip>
  );
}
