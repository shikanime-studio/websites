import type { ReactNode } from "react";
import { Fragment } from "react";
import { StudioApps } from "./StudioApps";
import { StudioBrand } from "./StudioBrand";

export interface StudioHeaderLink {
  href: string;
  label: string;
  active?: boolean;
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
  brand: {
    name: string;
    href: string;
  };
  links?: StudioHeaderLink[];
  /** Sits between the links and the actions: search, status, a picker. */
  center?: ReactNode;
  /** Right-hand cluster: language, notifications, account, sign-in. */
  actions?: ReactNode;
  /** Small-screen stand-in for `links`, usually a dropdown menu. */
  menu?: ReactNode;
  density?: "regular" | "compact";
  renderLink?: RenderLink;
}

/**
 * The bar on top of every app: a light, the name, then links → center →
 * actions, and the way to the other apps, over one hairline.
 */
export function StudioHeader({
  brand,
  links = [],
  center,
  actions,
  menu,
  density = "regular",
  renderLink = anchor,
}: StudioHeaderProps) {
  return (
    <header
      className={
        density === "compact"
          ? "studio-header studio-header--compact"
          : "studio-header"
      }
    >
      <div className="studio-shell studio-header__bar">
        {renderLink({
          href: brand.href,
          className: "studio-brand",
          children: (
            <StudioBrand
              mark={<span className="studio-led studio-led--pulse" />}
              name={brand.name}
            />
          ),
        })}

        {links.length > 0 ? (
          <nav aria-label={brand.name} className="studio-header__links">
            {links.map((link) => (
              <Fragment key={link.href}>
                {renderLink({
                  href: link.href,
                  className: "studio-nav-link",
                  children: link.label,
                  ...(link.active ? { "aria-current": "page" as const } : {}),
                })}
              </Fragment>
            ))}
          </nav>
        ) : null}

        {center ? <div className="studio-header__center">{center}</div> : null}

        <div className="studio-header__actions">{actions}</div>

        {menu ? <div className="studio-header__menu">{menu}</div> : null}

        <StudioApps current={brand.name} />
      </div>
    </header>
  );
}
