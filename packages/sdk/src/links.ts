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

/** Where one file of a link is. */
export const linkedFileUrl = (
  site: string,
  transfer: string,
  position: number,
): string => `${site}/api/t/${transfer}/${String(position)}`;

/**
 * Where Fade takes in the photos of a link. With a shared project they go in
 * the one that this device has for it, and else in one of their own.
 */
export const takeLinkUrl = (
  fade: string,
  transfer: string,
  project: string | null,
): string =>
  `${fade}/projects?${new URLSearchParams({
    link: transfer,
    ...(project === null ? {} : { shared: project }),
  }).toString()}`;
