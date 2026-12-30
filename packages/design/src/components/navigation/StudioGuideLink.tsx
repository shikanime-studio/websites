import type { MouseEvent } from "react";
import type { RenderLink, StudioHeaderLink } from "./StudioHeader";
import { useStudioWords } from "../../i18n/words";

/**
 * The guide of an app in the list behind the app's name, for a phone, where
 * the header has no tabs.
 */
export function StudioGuideLink({
  link: { href, label, icon, active },
  renderLink,
}: {
  link: StudioHeaderLink;
  renderLink: RenderLink;
}) {
  const words = useStudioWords();
  // The page may change without a new header, which would leave the list open.
  const close = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
  };
  return (
    // The link in it is what is pressed, by a finger and by a keyboard.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div onClick={close}>
      {renderLink({
        href,
        className: "studio-apps__link",
        children: (
          <>
            <span className="studio-apps__icon">{icon}</span>
            {label}
            <span className="studio-apps__purpose">{words.guidePurpose}</span>
          </>
        ),
        ...(active ? { "aria-current": "page" as const } : {}),
      })}
    </div>
  );
}
