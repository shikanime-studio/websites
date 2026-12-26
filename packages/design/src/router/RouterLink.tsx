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
  // Astryx passes the whole address as `to` as well, so ours comes last.
  return page ? (
    <Link
      {...props}
      activeOptions={{ exact: true }}
      hash={page.hash}
      search={defaultParseSearch(page.search) as never}
      to={page.pathname}
    >
      {children}
    </Link>
  ) : (
    <a download={download} href={href} target={target} {...props}>
      {children}
    </a>
  );
}
