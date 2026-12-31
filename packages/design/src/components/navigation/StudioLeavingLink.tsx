import type { ComponentProps } from "react";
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
}: ComponentProps<"a"> & {
  href: string;
  /** In place of the line under its words. */
  className?: string;
}) {
  const said = useLeaving(href, target);
  return (
    <a
      {...props}
      className={className}
      data-bubble={said ?? undefined}
      href={href}
      rel={target === "_blank" ? "noopener noreferrer" : undefined}
      target={target}
    >
      {children}
      <StudioLeaving target={target} to={href} />
    </a>
  );
}
