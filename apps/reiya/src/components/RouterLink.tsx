import type { ComponentProps } from "react";
import { Link } from "@tanstack/react-router";

const EXTERNAL = /^(?:[a-z]+:|#)/i;

/** What Astryx renders a link with, so its buttons move between our pages. */
export function RouterLink({
  href = "/",
  target,
  children,
  ...props
}: ComponentProps<"a">) {
  const where = target ? { target } : {};
  return EXTERNAL.test(href) ? (
    <a href={href} {...where} {...props}>
      {children}
    </a>
  ) : (
    <Link to={href} {...where} {...props}>
      {children}
    </Link>
  );
}
