import { studioApps, studioSite } from "../apps";
import { useStudioWords } from "../i18n/words";

/**
 * The way from any app to the studio and to the other apps. The browser opens
 * and closes the list, so it works before the page's scripts have run.
 */
export function StudioApps({ current }: { current: string }) {
  const words = useStudioWords();
  return (
    <>
      <button
        className="studio-key studio-apps__key"
        popoverTarget="studio-apps"
        type="button"
      >
        <svg
          aria-hidden="true"
          className="studio-apps__icon"
          height="12"
          viewBox="0 0 12 12"
          width="12"
        >
          <path d="M0 0h5v5H0zM7 0h5v5H7zM0 7h5v5H0zM7 7h5v5H7z" />
        </svg>
        <span className="studio-apps__word">{words.apps}</span>
      </button>
      <nav
        aria-label={words.studioApps}
        className="studio-apps"
        id="studio-apps"
        popover="auto"
      >
        {[studioSite, ...studioApps].map(({ name, href }) => (
          <a
            aria-current={name === current ? "true" : undefined}
            className="studio-apps__link"
            href={href}
            key={name}
          >
            {name}
            <span className="studio-apps__purpose">{words[`purpose.${name}`]}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
