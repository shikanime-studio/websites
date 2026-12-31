import type { RenderLink } from "./StudioHeader";

/** A link as the browser makes it, for an app that gives none of its own. */
export const browserLink: RenderLink = ({
  href,
  className,
  children,
  ...rest
}) => (
  <a className={className} href={href} {...rest}>
    {children}
  </a>
);
