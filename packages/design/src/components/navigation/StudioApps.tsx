import type { ReactNode } from "react";
import { studioApps, studioSite } from "../../apps";
import { useStudioWords } from "../../i18n/words";
import { StudioMark } from "../icons/StudioMark";
import { StudioName } from "./StudioName";

/**
 * The name of the app, which opens the way to the studio and the other apps.
 * The browser opens and closes the list, so it works before the page's scripts
 * have run.
 */
export function StudioApps({
  current,
  children,
}: {
  current: string;
  /** Pages of this app, such as its guide, for a phone: it has no tabs. */
  children?: ReactNode;
}) {
  const words = useStudioWords();
  return (
    <>
      <AppsKey current={current} />
      <nav
        aria-label={words.studioApps}
        className="studio-apps"
        id="studio-apps"
        popover="auto"
      >
        {children ? (
          <AppsGroup isForPhone label={current}>
            {children}
          </AppsGroup>
        ) : null}
        <AppsGroup label={words.studioApps}>
          {[studioSite, ...studioApps].map(({ name, href }) => (
            <AppLink
              href={href}
              isCurrent={name === current}
              key={name}
              name={name}
            />
          ))}
        </AppsGroup>
      </nav>
    </>
  );
}

/** The name of the app, which is the key to the list. */
function AppsKey({ current }: { current: string }) {
  const words = useStudioWords();
  // All that is shown, for who says the name of a key to press it.
  const name = current === studioSite.name ? current : `Shikanime ${current}`;
  return (
    <button
      aria-label={`${name}: ${words.changeApp}`}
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
  );
}

function AppLink({
  name,
  href,
  isCurrent,
}: Pick<(typeof studioApps)[number] | typeof studioSite, "name" | "href"> & {
  isCurrent: boolean;
}) {
  const words = useStudioWords();
  return (
    <a
      aria-current={isCurrent ? "true" : undefined}
      className="studio-apps__link"
      href={href}
    >
      <StudioMark app={name} size={20} />
      {name}
      <span className="studio-apps__purpose">{words[`purpose.${name}`]}</span>
    </a>
  );
}

/** A part of the list. Its name shows where the list has two of them. */
function AppsGroup({
  label,
  isForPhone = false,
  children,
}: {
  label: string;
  isForPhone?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      aria-label={label}
      className={
        isForPhone
          ? "studio-apps__group studio-apps__group--phone"
          : "studio-apps__group"
      }
      role="group"
    >
      <p aria-hidden="true" className="studio-apps__label">
        {label}
      </p>
      {children}
    </div>
  );
}
