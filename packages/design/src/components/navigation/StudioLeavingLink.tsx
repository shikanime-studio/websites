import type { ComponentPropsWithoutRef } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useRef } from "react";
import { useLeaving } from "../../leaving/useLeaving";
import { StudioLeaving } from "./StudioLeaving";

/**
 * A link in a text that leaves the app, with the arrow after its words and a
 * bubble that says where it leads. It looks like the text around it.
 */
export function StudioLeavingLink({
  href,
  children,
  className = "studio-leaving-link",
  target,
  ...props
}: ComponentPropsWithoutRef<"a"> & {
  href: string;
  /** In place of the line under its words. */
  className?: string;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const said = useLeaving(href, target);
  return (
    <>
      <a
        {...props}
        className={className}
        href={href}
        ref={linkRef}
        rel={target === "_blank" ? "noopener noreferrer" : undefined}
        target={target}
      >
        {children}
        <StudioLeaving target={target} to={href} />
      </a>
      {said === null ? null : <Tooltip anchorRef={linkRef} content={said} />}
    </>
  );
}
