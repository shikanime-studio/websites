import type { RenderLink, StudioHeaderLink, StudioHome } from "./StudioHeader";
import { useStudioWords } from "../../i18n/words";
import { HomeIcon } from "../icons/HomeIcon";
import { browserLink } from "./browser-link";
import { PageLink } from "./PageLink";

/**
 * The pages that people open most, under the thumb: a bar at the foot of a phone,
 * above its home bar. It starts with the app's first page, and is the same on
 * every page, so it holds no tools. A wider window has the header's links.
 */
export function StudioTabBar({
  label,
  home,
  tabs,
  renderLink = browserLink,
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
      {all.map((tab) => (
        <PageLink
          className="studio-tab"
          key={tab.href}
          link={tab}
          renderLink={renderLink}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </PageLink>
      ))}
    </nav>
  );
}
