/** The page of an app that a link leads to. */
export interface PageAddress {
  readonly pathname: string;
  /** With its "?", or empty. */
  readonly search: string;
  /** Without its "#", or empty. */
  readonly hash: string;
}

/** A path on this site. `//host` and `/\host` lead to another one. */
const OWN_PATH = /^\/(?![/\\])/;

/** Answers of the server: files and data, which no page shows. */
const SERVER_PATH = /^\/(?:api|rpc)(?:\/|$)/;

const ADDRESS = /^([^?#]*)(\?[^#]*)?(?:#(.*))?$/s;

/** Null for what only the browser can open: another site, a file, a section. */
export function pageOf(href: string): PageAddress | null {
  const [, pathname = "", search = "", hash = ""] = ADDRESS.exec(href) ?? [];
  return OWN_PATH.test(pathname) && !SERVER_PATH.test(pathname)
    ? { pathname, search, hash }
    : null;
}
