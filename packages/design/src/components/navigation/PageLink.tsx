import type { ReactNode } from "react";
import type { RenderLink, StudioHeaderLink } from "./StudioHeader";
import { Tooltip } from "@astryxdesign/core/Tooltip";

/** Leads to a page, or is grey and says why it leads nowhere for now. */
export function PageLink({
  link: { href, label, active, disabledMessage },
  className,
  renderLink,
  children,
}: {
  link: StudioHeaderLink;
  className: string;
  renderLink: RenderLink;
  children: ReactNode;
}) {
  return disabledMessage === undefined ? (
    renderLink({
      href,
      className,
      children,
      ...(active ? { "aria-current": "page" } : {}),
    })
  ) : (
    <Tooltip content={`${label}: ${disabledMessage}`}>
      <span
        aria-disabled="true"
        className={className}
        // It has no address, and the search points at it by this.
        data-greyed-page={href}
        role="link"
        tabIndex={0}
      >
        {children}
      </span>
    </Tooltip>
  );
}
