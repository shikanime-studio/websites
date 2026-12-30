import { Option } from "effect";

/** Where someone is in the guide. */
export interface Spot {
  /** The page: `guides/export`, or nothing for the first one. */
  readonly path: string;
  /** The heading to begin at, by its id. */
  readonly part?: string | undefined;
}

/** The first page, from its beginning. */
export const first: Spot = { path: "" };

const edges = /^\/|\/$/g;

/** The address of a spot, in an app that has its guide at `base`. */
export const toAddress = (base: string, { path, part }: Spot): string =>
  `${path === "" ? base : `${base}/${path}`}${part ? `#${part}` : ""}`;

/** The spot that a link leads to, or none when it leaves the guide. */
export function fromAddress(base: string, link: URL): Option.Option<Spot> {
  const { pathname, hash } = link;
  if (pathname !== base && !pathname.startsWith(`${base}/`)) {
    return Option.none();
  }
  const path = pathname.slice(base.length).replace(edges, "");
  return Option.some(
    hash === "" ? { path } : { path, part: decodeURIComponent(hash.slice(1)) },
  );
}
