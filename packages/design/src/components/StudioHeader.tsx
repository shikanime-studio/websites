import type { ReactNode } from "react";
import { Fragment } from "react";
import { StudioApps } from "./StudioApps";
import { StudioBrand } from "./StudioBrand";

export interface StudioHeaderLink {
  href: string;
  label: string;
  /**
   * Before the label, and hidden from screen readers. Where the bar is too
   * narrow for the words, it is all that shows.
   */
  icon?: ReactNode;
  active?: boolean;
}

/** Lets each app keep its own router for internal navigation. */
export interface RenderLinkProps {
  href: string;
  className?: string;
  title?: string;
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
  brand: {
    name: string;
    href: string;
  };
  links?: StudioHeaderLink[];
  /** Sits between the links and the actions: search, status, a picker. */
  center?: ReactNode;
  /** The app's own keys: an editor's tools, notifications. */
  actions?: ReactNode;
  /** A `StudioLanguageMenu`, in an app that has more than one language. */
  language?: ReactNode;
  /** A `StudioUserMenu`, in an app that people sign in to. */
  user?: ReactNode;
  /** Stands in for `links` on a phone. */
  menu?: ReactNode;
  renderLink?: RenderLink;
}

/**
 * The bar on top of every app, in one order: the logo, the menu (the other
 * apps, then this one's pages), what the app itself needs, the language, and
 * the user in the corner.
 */
export function StudioHeader({
  brand,
  links = [],
  center,
  actions,
  language,
  user,
  menu,
  renderLink = anchor,
}: StudioHeaderProps) {
  return (
    <header className="studio-header">
      <div className="studio-shell studio-header__bar">
        {renderLink({
          href: brand.href,
          className: "studio-brand",
          children: <StudioBrand live name={brand.name} />,
        })}

        <StudioApps current={brand.name} />

        {links.length > 0 ? (
          <nav aria-label={brand.name} className="studio-header__links">
            {links.map((link) => (
              <Fragment key={link.href}>
                {renderLink({
                  href: link.href,
                  className: "studio-nav-link",
                  children: (
                    <>
                      {link.icon}
                      <span className="studio-nav-link__label">
                        {link.label}
                      </span>
                    </>
                  ),
                  ...(link.icon ? { title: link.label } : {}),
                  ...(link.active ? { "aria-current": "page" as const } : {}),
                })}
              </Fragment>
            ))}
          </nav>
        ) : null}

        {menu ? <div className="studio-header__menu">{menu}</div> : null}

        {center ? <div className="studio-header__center">{center}</div> : null}

        <div className="studio-header__actions">
          {actions}
          {language}
          {user}
        </div>
      </div>
    </header>
  );
}
