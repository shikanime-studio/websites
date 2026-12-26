import type { ReactNode } from "react";
import type { RenderLink } from "./StudioHeader";
import { Fragment } from "react";

interface StudioTabShared {
  label: string;
  /** About 20 pixels wide, and hidden from screen readers. */
  icon: ReactNode;
  active?: boolean;
  isDisabled?: boolean;
}

/** A tab leads to a page of the app, or opens one of its tools. */
export type StudioTab = StudioTabShared &
  ({ href: string; onSelect?: never } | { onSelect: () => void; href?: never });

const anchor: RenderLink = ({ href, className, children, ...rest }) => (
  <a className={className} href={href} {...rest}>
    {children}
  </a>
);

/**
 * What an app does most, under the thumb: a bar at the foot of a phone, above
 * its home bar. A wider window has the header's links instead.
 */
export function StudioTabBar({
  label,
  tabs,
  renderLink = anchor,
}: {
  label: string;
  tabs: readonly StudioTab[];
  renderLink?: RenderLink;
}) {
  return (
    <nav aria-label={label} className="studio-tabs">
      {tabs.map((tab) => {
        const content = (
          <>
            {tab.icon}
            <span>{tab.label}</span>
          </>
        );
        return (
          <Fragment key={tab.label}>
            {tab.href === undefined ? (
              <button
                aria-expanded={tab.active ?? false}
                className="studio-tab"
                disabled={tab.isDisabled}
                onClick={tab.onSelect}
                type="button"
              >
                {content}
              </button>
            ) : (
              renderLink({
                href: tab.href,
                className: "studio-tab",
                children: content,
                ...(tab.active ? { "aria-current": "page" as const } : {}),
              })
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
