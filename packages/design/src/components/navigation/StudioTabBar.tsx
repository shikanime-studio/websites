import type { ReactNode } from "react";
import type { RenderLink, StudioHome } from "./StudioHeader";
import { Fragment } from "react";
import { useStudioWords } from "../../i18n/words";
import { HomeIcon } from "../icons/HomeIcon";

interface StudioTabShared {
  label: string;
  /** About 20 pixels wide, and hidden from screen readers. */
  icon: ReactNode;
  active?: boolean;
  /** Greys it, and keeps it from leading anywhere. */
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
 * its home bar. It starts with the app's first page. A wider window has the header's links instead.
 */
export function StudioTabBar({
  label,
  home,
  tabs,
  renderLink = anchor,
}: {
  /** What screen readers call the bar. */
  label: string;
  /** The app's first page, which is always the first tab. */
  home?: StudioHome;
  /** The app's other pages, after Home. */
  tabs: readonly StudioTab[];
  renderLink?: RenderLink;
}) {
  const words = useStudioWords();
  const all: readonly StudioTab[] = home
    ? [{ label: words.home, icon: <HomeIcon />, ...home }, ...tabs]
    : tabs;
  return (
    <nav aria-label={label} className="studio-tabs">
      {all.map((tab) => {
        const content = (
          <>
            {tab.icon}
            <span>{tab.label}</span>
          </>
        );
        return (
          <Fragment key={tab.label}>
            {tab.href === undefined || tab.isDisabled ? (
              <button
                aria-expanded={
                  tab.href === undefined ? (tab.active ?? false) : undefined
                }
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
