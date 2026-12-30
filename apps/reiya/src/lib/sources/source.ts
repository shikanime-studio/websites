import type { HttpClient } from "effect/http";
import { Effect, Option, Schema, Stream } from "effect";

/** The name a source gives to something of its own: "Q1046742". */
export const ExternalId = Schema.NonEmptyString.pipe(
  Schema.brand("ExternalId"),
);
export type ExternalIdType = (typeof ExternalId)["Type"];

const Name = Schema.Trim.pipe(Schema.check(Schema.isNonEmpty()));

const shared = {
  externalId: ExternalId,
  /** Its page at the source. */
  url: Schema.String.check(Schema.isPattern(/^https:\/\/\S+$/)),
  name: Name,
  japaneseName: Schema.NullOr(Name),
  description: Schema.NullOr(Name),
  /** How many encyclopedias write about it: the best known come first. */
  articleCount: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
};

export const FoundSeries = Schema.TaggedStruct("Series", shared);
export const FoundCharacter = Schema.TaggedStruct("Character", {
  ...shared,
  /** The series it is in, by their names at the same source. */
  series: Schema.Array(ExternalId),
});

/** What a source says about one thing. Another kind of thing is added here. */
export const Found = Schema.Union([FoundSeries, FoundCharacter]);
export type FoundType = (typeof Found)["Type"];

/** A source did not answer, or not with what it promises. */
export class SourceFailed extends Schema.TaggedError<SourceFailed>()(
  "SourceFailed",
  { source: Schema.String, message: Schema.String },
) {}

/** Some of what a source has, and where to go on from there. */
export interface Page {
  readonly found: readonly FoundType[];
  /** Kept as it is, and handed back to the source the next time. */
  readonly cursor: string;
  /** Whether there is more to read at once, or it is up to date. */
  readonly rest: "more" | "none";
}

/**
 * Somewhere that things in Reiya come from. It is read as a stream of what
 * changed, from a cursor that only the source itself understands.
 */
export interface Source {
  /** Never changed once it is online: what it brought is kept under it. */
  readonly id: string;
  readonly name: string;
  readonly websiteUrl: string;
  readonly licenseName: string;
  readonly licenseUrl: string;
  readonly read: (
    cursor: Option.Option<string>,
  ) => Effect.Effect<Page, SourceFailed, HttpClient.HttpClient>;
}

/** What changed at a source since a cursor, a page at a time. */
export const pages = (
  source: Source,
  since: Option.Option<string>,
): Stream.Stream<Page, SourceFailed, HttpClient.HttpClient> =>
  Stream.paginate(since, (cursor) =>
    source
      .read(cursor)
      .pipe(
        Effect.map(
          (page) =>
            [
              [page],
              page.rest === "more"
                ? Option.some(Option.some(page.cursor))
                : Option.none(),
            ] as const,
        ),
      ),
  );
