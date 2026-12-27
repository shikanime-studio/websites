import { studioApps, studioSite } from "../apps";
import { StudioName } from "./StudioBrand";

/**
 * The name of the app, which opens the way to the studio and the other apps.
 * The browser opens and closes the list, so it works before the page's scripts
 * have run.
 */
export function StudioApps({ current }: { current: string }) {
  return (
    <>
      <button
        aria-label={`${current}: change app`}
        className="studio-apps__key"
        popoverTarget="studio-apps"
        type="button"
      >
        <StudioName name={current} />
        <svg
          aria-hidden="true"
          className="studio-apps__arrow"
          height="10"
          viewBox="0 0 10 10"
          width="10"
        >
          <path d="M1 3l4 4 4-4" />
        </svg>
        <span className="studio-led studio-led--pulse" />
      </button>
      <nav
        aria-label="Studio apps"
        className="studio-apps"
        id="studio-apps"
        popover="auto"
      >
        {[studioSite, ...studioApps].map(({ name, purpose, href }) => (
          <a
            aria-current={name === current ? "true" : undefined}
            className="studio-apps__link"
            href={href}
            key={name}
          >
            {name}
            <span className="studio-apps__purpose">{purpose}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
