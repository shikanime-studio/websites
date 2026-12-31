import type { ReactNode } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useId, useRef } from "react";
import { useLeaving } from "../../leaving/useLeaving";
import { RouterLink } from "../../router/RouterLink";
import { Icon } from "../icons/Icon";
import { StudioLeaving } from "../navigation/StudioLeaving";

function WayWords({
  id,
  name,
  hint,
}: {
  id: string;
  name: string;
  hint: string | undefined;
}) {
  return (
    <span className="studio-setting-way__words">
      <span className="studio-setting__name" id={`${id}name`}>
        {name}
      </span>
      {hint ? (
        <span className="studio-setting__hint" id={`${id}hint`}>
          {hint}
        </span>
      ) : null}
    </span>
  );
}

/** A row that leads somewhere: a section, a page, or another site. */
export function StudioSettingWay({
  href,
  name,
  hint,
  icon,
  isHere = false,
}: {
  href: string;
  /** Where it leads. */
  name: string;
  /** What is there. */
  hint?: string;
  /** Before the name, a line drawing of 16 by 16. */
  icon?: ReactNode;
  /** Whether what it leads to is on screen. */
  isHere?: boolean;
}) {
  const id = useId();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const leaving = useLeaving(href);
  return (
    <RouterLink
      aria-current={isHere ? "page" : undefined}
      aria-labelledby={`${id}name`}
      className="studio-setting-way"
      href={href}
      ref={linkRef}
      {...(hint ? { "aria-describedby": `${id}hint` } : {})}
    >
      {icon ? <span className="studio-setting-way__icon">{icon}</span> : null}
      <WayWords hint={hint} id={id} name={name} />
      {leaving !== null ? (
        <>
          <StudioLeaving to={href} />
          <Tooltip anchorRef={linkRef} content={leaving} />
        </>
      ) : (
        <Icon>
          <path d="M6 3l5 5-5 5" />
        </Icon>
      )}
    </RouterLink>
  );
}
