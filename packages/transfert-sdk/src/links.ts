import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { LinkGone } from "./sending";
import { TransferId } from "./transfer";

/**
 * What is behind a link of Transfert, for a page of another app. Whoever has a
 * link may see it, so nobody has to sign in or allow anything. The files come
 * as plain bytes from `linkedFileUrl`.
 */

/** It has a password, which is only ever given to Transfert itself. */
export class LinkLocked extends Schema.TaggedError<LinkLocked>()(
  "LinkLocked",
  {},
) {}

/** Its files were asked for with a request, and only who asked gets them. */
export class LinkPrivate extends Schema.TaggedError<LinkPrivate>()(
  "LinkPrivate",
  {},
) {}

export const LinkContentsSchema = Schema.Struct({
  /** What the sender called it, or null. */
  title: Schema.NullOr(Schema.String),
  /** Whether `linkedZipUrl` has them all. Large ones go one by one. */
  isZipped: Schema.Boolean,
  /** In their order: the first is at position 0. */
  files: Schema.Array(
    Schema.Struct({
      position: Schema.Int,
      name: Schema.String,
      size: Schema.Int,
    }),
  ),
});
export type LinkContents = typeof LinkContentsSchema.Type;

/** Where Transfert answers the calls below. */
export const linksPath = "/rpc/links";

export class LinkRpcs extends RpcGroup.make(
  Rpc.make("look", {
    payload: { id: TransferId },
    success: LinkContentsSchema,
    error: Schema.Union([LinkGone, LinkLocked, LinkPrivate]),
  }),
) {}

/** Where all the files of a link are, in one zip. */
export const linkedZipUrl = (site: string, transfer: string): string =>
  `${site}/api/t/${transfer}`;

/** Where one file of a link is. */
export const linkedFileUrl = (
  site: string,
  transfer: string,
  position: number,
): string => `${linkedZipUrl(site, transfer)}/${String(position)}`;
