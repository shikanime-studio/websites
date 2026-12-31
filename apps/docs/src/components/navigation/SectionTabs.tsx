import type { Section } from "../../data/sections";
import { RouterLink } from "@shikanime-studio/design/router";
import { sections } from "../../data/sections";
import { addressOf } from "../../lib/addresses";

const tabs: readonly Section[] = sections;

/** The sections, under the thumb: `StudioTabBar`, with words short enough. */
export function SectionTabs({
  section,
}: {
  /** The path of the section on show. */
  section: string | undefined;
}) {
  return (
    <nav aria-label="Sections" className="studio-tabs">
      {tabs.map(({ path, label, short, icon }) => (
        <RouterLink
          aria-current={path === section ? "page" : undefined}
          aria-label={short ? `${short}: ${label}` : label}
          className="studio-tab"
          href={addressOf(path)}
          key={path}
        >
          <svg
            aria-hidden="true"
            fill="none"
            height="16"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            viewBox="0 0 16 16"
            width="16"
          >
            <path d={icon} />
          </svg>
          <span>{short ?? label}</span>
        </RouterLink>
      ))}
    </nav>
  );
}
