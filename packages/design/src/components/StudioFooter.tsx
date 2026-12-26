import type { ReactNode } from "react";
import type { RenderLink } from "./StudioHeader";
import { Fragment } from "react";
import { studioApps, studioSite } from "../apps";
import { StudioBrand } from "./StudioBrand";

export interface StudioFooterLink {
  href: string;
  label: string;
}

export interface StudioFooterProps {
  /** The name of the app that shows it. */
  current: string;
  /** The app's own pages, before the way to the other apps. */
  links?: StudioFooterLink[];
  note?: string;
  /** What the header has no room for on a phone, such as the language. */
  actions?: ReactNode;
  /** For the app's own links: the others leave the app. */
  renderLink?: RenderLink;
}

const anchor: RenderLink = ({ href, className, children, ...rest }) => (
  <a className={className} href={href} {...rest}>
    {children}
  </a>
);

/** The footer that closes every page: the studio, its apps, the year. */
export function StudioFooter({
  current,
  links = [],
  note = `© ${String(new Date().getFullYear())} Shikanime Studio`,
  actions,
  renderLink = anchor,
}: StudioFooterProps) {
  return (
    <footer className="studio-footer">
      <div className="studio-shell studio-footer__inner">
        <a className="studio-brand" href={studioSite.href}>
          <StudioBrand name={studioSite.name} />
        </a>

        <nav aria-label="Footer" className="studio-footer__links">
          {links.map((link) => (
            <Fragment key={link.href}>
              {renderLink({
                href: link.href,
                className: "studio-footer__link",
                children: link.label,
              })}
            </Fragment>
          ))}
          {studioApps.map(({ name, href }) => (
            <a
              aria-current={name === current ? "true" : undefined}
              className="studio-footer__link studio-footer__app"
              href={href}
              key={name}
            >
              {name}
            </a>
          ))}
        </nav>

        {actions}

        <p className="studio-footer__note">{note}</p>
      </div>
    </footer>
  );
}
