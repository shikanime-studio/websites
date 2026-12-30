import type { ExportOptions } from "@shikanime-studio/images";
import type { Stamp } from "../edits/edits";
import { ExportOptionsSchema } from "@shikanime-studio/images";
import { Equal, Option, Schema } from "effect";
import { drawnGraph, GraphSchema } from "../edits/edit-graph";

/**
 * A release as data: photos of a project that were exported together, with
 * their edits as they were then. Nothing here touches storage, files or React.
 *
 * What it holds of the photos never changes. Only the ways they were exported
 * are added to, and its name can be another.
 */

const ReleasedPhotoSchema = Schema.Struct({
  /** What the project calls it. */
  id: Schema.String,
  /** For who looks at it once the photo is gone from the project. */
  name: Schema.String,
  /** All its steps, also those that were hidden. */
  graph: GraphSchema,
});
export type ReleasedPhoto = typeof ReleasedPhotoSchema.Type;

/** A link that people get the photos of a release with, until it ends. */
const ReleaseLinkSchema = Schema.Struct({
  id: Schema.String,
  url: Schema.String.check(Schema.isPattern(/^https?:\/\//)),
  expiresAt: Schema.Finite,
});
export type ReleaseLink = typeof ReleaseLinkSchema.Type;

export const ReleaseFormat = 1;

const ReleaseSchema = Schema.Struct({
  /** A newer Fade counts on, and an older one then leaves it alone. */
  format: Schema.Literal(ReleaseFormat),
  id: Schema.String,
  project: Schema.String,
  /** From 1 in each project, in the order they were made. */
  number: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  /** Null until someone gives it one. */
  name: Schema.NullOr(Schema.String),
  createdAt: Schema.Finite,
  /** Every way that it was exported, the first one first. */
  exports: Schema.Array(ExportOptionsSchema).check(Schema.isMinLength(1)),
  photos: Schema.Array(ReleasedPhotoSchema).check(Schema.isMinLength(1)),
  /** Every link that it was sent with, the first one first. */
  links: Schema.optionalKey(Schema.Array(ReleaseLinkSchema)),
});
export type Release = typeof ReleaseSchema.Type;

/**
 * A release as it was stored. What this Fade does not know of it stays in it.
 * Nothing for a format that it can't read.
 */
export const releaseFrom: (record: unknown) => Option.Option<Release> =
  Option.liftPredicate(Schema.is(ReleaseSchema));

/** What was exported together, before it has a number. */
export interface Batch {
  readonly photos: readonly ReleasedPhoto[];
  readonly options: ExportOptions;
}

export const createRelease = (
  project: string,
  number: number,
  { photos, options }: Batch,
  stamp: Stamp,
): Release => ({
  ...{ format: ReleaseFormat, id: stamp.id(), project, number, name: null },
  ...{ createdAt: stamp.now(), exports: [options], photos },
});

const looksSame = (one: ReleasedPhoto, other: ReleasedPhoto): boolean =>
  Equal.equals(drawnGraph(one.graph), drawnGraph(other.graph));

/** How the photos of a release are other ones than those of another. */
export interface Difference {
  readonly added: number;
  readonly leftOut: number;
  /** In both, but looking another way. */
  readonly edited: number;
}

type Photos = Pick<Release, "photos">;

export function differenceBetween(before: Photos, after: Photos): Difference {
  const old = new Map(before.photos.map((photo) => [photo.id, photo]));
  const kept = after.photos.flatMap((photo) => {
    const was = old.get(photo.id);
    return was ? [{ was, photo }] : [];
  });
  return {
    added: after.photos.length - kept.length,
    leftOut: before.photos.length - kept.length,
    edited: kept.filter(({ was, photo }) => !looksSame(was, photo)).length,
  };
}

/** Whether both have the same photos, which look the same. */
export function isSameBatch(before: Photos, after: Photos): boolean {
  const { added, leftOut, edited } = differenceBetween(before, after);
  return added + leftOut + edited === 0;
}

/** Notes another way that it was exported, unless it is known. */
export const withExport = (
  release: Release,
  options: ExportOptions,
): Release =>
  release.exports.some((known) => Equal.equals(known, options))
    ? release
    : { ...release, exports: [...release.exports, options] };

/** Notes a link that it was sent with, once. */
export const withLink = (
  release: Release,
  { id, url, expiresAt }: ReleaseLink,
): Release => ({
  ...release,
  links: [
    ...(release.links ?? []).filter((known) => known.id !== id),
    { id, url, expiresAt },
  ],
});

/** The links that still give the photos, the latest first. */
export const openLinks = (
  { links = [] }: Pick<Release, "links">,
  now: number,
): readonly ReleaseLink[] =>
  links.filter(({ expiresAt }) => expiresAt > now).reverse();

/** Without a name it goes by its number again. */
export const renameRelease = (release: Release, name: string): Release => ({
  ...release,
  name: name.trim() || null,
});

/** The name of the version that brings back the edits of a release. */
export const versionLabel = ({ number }: Pick<Release, "number">): string =>
  `Release ${number}`;
