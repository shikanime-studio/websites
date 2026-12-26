import type { ComponentProps } from "react";
import { defaultParseSearch, Link } from "@tanstack/react-router";
import { pageOf } from "./address";

/**
 * A link that changes page without loading the app again, for an address that
 * is one of its pages. Give it to Astryx's `LinkProvider`, whose buttons and
 * links otherwise reload everything.
 */
export function RouterLink({
  href = "/",
  target,
  download,
  children,
  ...props
}: ComponentProps<"a">) {
  const isElsewhere = target !== undefined && target !== "_self";
  const page =
    isElsewhere || download !== undefined ? null : pageOf(href);
  return page ? (
    <Link
      activeOptions={{ exact: true }}
      hash={page.hash}
      search={defaultParseSearch(page.search) as never}
      to={page.pathname}
      {...props}
    >
      {children}
    </Link>
  ) : (
    <a download={download} href={href} target={target} {...props}>
      {children}
    </a>
  );
}
