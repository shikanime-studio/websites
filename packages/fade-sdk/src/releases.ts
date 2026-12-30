import { TransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Schema } from "effect";

/**
 * Finished photos of a shared project that went out with a link of Transfert.
 * Fade keeps where they are for as long as the link works, and not the photos.
 */

const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

/** What who sends a release says of it. */
export const SentReleaseSchema = Schema.Struct({
  /** Of the transfer: `transferUrl` has its address. */
  id: TransferId,
  /** Counted from 1 by who sent it, for each project on their device. */
  number: Count,
  /** What they call it, if anything. */
  name: Schema.NullOr(Schema.String.check(Schema.isMaxLength(200))),
  photos: Count,
  /** In milliseconds. Nobody can get the photos after it. */
  expiresAt: Schema.Int,
});
export type SentRelease = typeof SentReleaseSchema.Type;

/** The same, as everyone in the project sees it. */
export const ProjectReleaseSchema = Schema.Struct({
  ...SentReleaseSchema.fields,
  sentAt: Schema.Int,
  /** By their id in Accounts. They may have left the project since. */
  sender: Schema.Struct({ id: Schema.String, name: Schema.String }),
});
export type ProjectRelease = typeof ProjectReleaseSchema.Type;
