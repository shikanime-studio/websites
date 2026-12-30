import type { MouseEvent } from "react";
import type { RenderLink, StudioHelpPage } from "./StudioHeader";

/**
 * A page about the app in the list behind the app's name, for a phone, where the
 * header has no tabs.
 */
export function StudioHelpLink({
  page: { href, label, icon, active, purpose },
  renderLink,
}: {
  page: StudioHelpPage;
  renderLink: RenderLink;
}) {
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
            <span className="studio-apps__purpose">{purpose}</span>
          </>
        ),
        ...(active ? { "aria-current": "page" as const } : {}),
      })}
    </div>
  );
}
