import type { RenderLink, StudioHeaderLink, StudioHome } from "./StudioHeader";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { Fragment } from "react";
import { useStudioWords } from "../../i18n/words";
import { HomeIcon } from "../icons/HomeIcon";

const anchor: RenderLink = ({ href, className, children, ...rest }) => (
  <a className={className} href={href} {...rest}>
    {children}
  </a>
);

/**
 * The pages that people open most, under the thumb: a bar at the foot of a phone,
 * above its home bar. It starts with the app's first page, and is the same on
 * every page, so it holds no tools. A wider window has the header's links.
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
  tabs: readonly StudioHeaderLink[];
  renderLink?: RenderLink;
}) {
  const words = useStudioWords();
  const all: readonly StudioHeaderLink[] = home
    ? [{ label: words.home, icon: <HomeIcon />, ...home }, ...tabs]
    : tabs;
  return (
    <nav aria-label={label} className="studio-tabs">
      {all.map(({ href, label: name, icon, active, disabledMessage }) => {
        const children = (
          <>
            {icon}
            <span>{name}</span>
          </>
        );
        return disabledMessage === undefined ? (
          <Fragment key={href}>
            {renderLink({
              href,
              className: "studio-tab",
              children,
              ...(active ? { "aria-current": "page" as const } : {}),
            })}
          </Fragment>
        ) : (
          <Tooltip content={`${name}: ${disabledMessage}`} key={href}>
            <span
              aria-disabled="true"
              className="studio-tab"
              role="link"
              tabIndex={0}
            >
              {children}
            </span>
          </Tooltip>
        );
      })}
    </nav>
  );
}
