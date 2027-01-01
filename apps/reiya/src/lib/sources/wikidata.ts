import type { FeedPolicy } from "../policy";
import type { FoundType, Page, Source } from "./source";
import { Effect, Option, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { ExternalId, Found, SourceFailed } from "./source";

const ID = "wikidata";
const ENDPOINT = "https://query.wikidata.org/sparql";

type Reading = Pick<FeedPolicy, "pageSize" | "patience">;

/** What Wikidata calls each kind of thing. */
const KINDS = {
  /** A manga, an anime on television, a franchise. */
  Series: ["Q21198342", "Q63952888", "Q196600"],
  /** Of an anime, of a manga. */
  Character: ["Q80447738", "Q87576284"],
} as const satisfies Record<FoundType["_tag"], readonly string[]>;

const ItemId = Schema.String.check(Schema.isPattern(/^Q[1-9]\d*$/));
const Moment = Schema.String.check(
  Schema.isPattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/),
);

/** The last thing that was read: when it changed, and which it was. */
const Position = Schema.Struct({ changedAt: Moment, item: ItemId });
type PositionType = (typeof Position)["Type"];

const Cursor = Schema.fromJsonString(
  Schema.Struct({
    Series: Schema.NullOr(Position),
    Character: Schema.NullOr(Position),
    /** Whose turn it is. Cursors from before there were turns have none. */
    next: Schema.optional(Schema.Literals(["Series", "Character"])),
  }),
);
type CursorType = (typeof Cursor)["Type"];

const start: CursorType = { Series: null, Character: null };
const readCursor = Schema.decodeUnknownOption(Cursor);
const writeCursor = Schema.encodeSync(Cursor);

const ENTITY = "http://www.wikidata.org/entity/";
const Entity = Schema.TemplateLiteralParser([Schema.Literal(ENTITY), ItemId]);

const cell = <S extends Schema.Top>(value: S) => Schema.Struct({ value });
const answerOf = <S extends Schema.Top>(row: S) =>
  Schema.Struct({ results: Schema.Struct({ bindings: Schema.Array(row) }) });

const ChangedRow = Schema.Struct({
  item: cell(Entity),
  changed: cell(Moment),
});

const Changed = answerOf(ChangedRow);

const AboutRow = Schema.Struct({
  item: cell(Entity),
  articles: cell(Schema.FiniteFromString),
  english: Schema.optional(cell(Schema.String)),
  japanese: Schema.optional(cell(Schema.String)),
  about: Schema.optional(cell(Schema.String)),
  /** Entities, with a space between them. */
  works: Schema.optional(cell(Schema.String)),
});
type AboutType = (typeof AboutRow)["Type"];
const About = answerOf(AboutRow);

const items = (ids: readonly string[]) => ids.map((id) => `wd:${id}`).join(" ");

/** What changed after a position, the oldest change first. */
export const changedSince = (
  kind: keyof typeof KINDS,
  after: PositionType | null,
  pageSize: number,
): string => `SELECT ?item (MAX(?at) AS ?changed) WHERE {
  VALUES ?kind { ${items(KINDS[kind])} }
  ?item wdt:P31 ?kind ; schema:dateModified ?at .
  ${
    after === null
      ? ""
      : `FILTER(?at > "${after.changedAt}"^^xsd:dateTime ||
    (?at = "${after.changedAt}"^^xsd:dateTime && STR(?item) > "${ENTITY}${after.item}"))`
  }
} GROUP BY ?item ORDER BY ?changed STR(?item) LIMIT ${String(pageSize)}`;

const about = (ids: readonly string[]) => `SELECT ?item ?articles
  (SAMPLE(?en) AS ?english) (SAMPLE(?ja) AS ?japanese)
  (SAMPLE(?text) AS ?about)
  (GROUP_CONCAT(DISTINCT STR(?work); separator=" ") AS ?works)
WHERE {
  VALUES ?item { ${items(ids)} }
  ?item wikibase:sitelinks ?articles .
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item rdfs:label ?ja FILTER(LANG(?ja) = "ja") }
  OPTIONAL { ?item schema:description ?text FILTER(LANG(?text) = "en") }
  OPTIONAL { ?item wdt:P1441 ?work }
} GROUP BY ?item ?articles`;

const failed = (cause: unknown) =>
  new SourceFailed({
    source: ID,
    message: cause instanceof Error ? cause.message : String(cause),
  });

const ask = <Row>(
  answer: Schema.ConstraintDecoder<{
    readonly results: { readonly bindings: readonly Row[] };
  }>,
  { query, patience }: { query: string } & Pick<Reading, "patience">,
) =>
  HttpClient.execute(
    HttpClientRequest.post(ENDPOINT).pipe(
      HttpClientRequest.setHeaders({
        accept: "application/sparql-results+json",
        // Wikimedia turns away those that do not say who they are.
        "user-agent": "Reiya/1.0 (https://reiya.shikanime.studio)",
      }),
      HttpClientRequest.bodyUrlParams({ query }),
    ),
  ).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.flatMap(HttpClientResponse.schemaBodyJson(answer)),
    Effect.map(({ results }) => results.bindings),
    Effect.timeout(patience),
    Effect.mapError(failed),
  );

const decodeFound = Schema.decodeUnknownOption(Found);
const isExternalId = Schema.is(ExternalId);

const textOf = (said: { readonly value: string } | undefined) =>
  said?.value.trim() || null;

/** None when it has no name in a language that Reiya reads. */
const toFound = (
  _tag: FoundType["_tag"],
  { item, articles, english, japanese, about, works }: AboutType,
): readonly FoundType[] => {
  const [, externalId] = item.value;
  return Option.toArray(
    decodeFound({
      _tag,
      externalId,
      url: `https://www.wikidata.org/wiki/${externalId}`,
      name: textOf(english) ?? textOf(japanese),
      japaneseName: textOf(japanese),
      description: textOf(about),
      articleCount: articles.value,
      series: (works?.value ?? "")
        .split(" ")
        .map((work) => work.replace(ENTITY, ""))
        .filter(isExternalId)
        .sort(),
    }),
  );
};

const readKind = Effect.fnUntraced(function* (
  kind: keyof typeof KINDS,
  cursor: CursorType,
  { pageSize, patience }: Reading,
) {
  const changed = yield* ask(Changed, {
    query: changedSince(kind, cursor[kind], pageSize),
    patience,
  });
  const last = changed.at(-1);
  if (last === undefined) return { cursor, found: [], isFull: false };
  const rows = yield* ask(About, {
    query: about(changed.map(({ item }) => item.value[1])),
    patience,
  });
  return {
    cursor: {
      ...cursor,
      [kind]: { changedAt: last.changed.value, item: last.item.value[1] },
    },
    found: rows.flatMap((row) => toFound(kind, row)),
    isFull: changed.length >= pageSize,
  };
});

/**
 * They take turns, a page each, so that the first characters don't wait for all
 * series, which take days.
 */
const turnsOf = ({ next, Series }: CursorType) =>
  (next ?? (Series === null ? "Series" : "Character")) === "Series"
    ? (["Series", "Character"] as const)
    : (["Character", "Series"] as const);

/**
 * Series and characters from Wikidata, whose data anyone may use for anything.
 * It says when each thing last changed, so only that is read. Its pictures have
 * licenses of their own, and are left there.
 */
export const wikidata = (reading: Reading): Source => ({
  id: ID,
  name: "Wikidata",
  websiteUrl: "https://www.wikidata.org/",
  licenseName: "CC0 1.0",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  read: Effect.fn("wikidata.read")(function* (since) {
    const cursor = Option.getOrElse(
      Option.flatMap(since, readCursor),
      () => start,
    );
    const [turn, other] = turnsOf(cursor);
    const first = yield* readKind(turn, cursor, reading);
    const page = (
      { cursor: next, found }: typeof first,
      rest: Page["rest"],
    ): Page => ({
      cursor: writeCursor({ ...next, next: other }),
      found,
      rest,
    });
    if (first.isFull) return page(first, "more");
    const second = yield* readKind(other, first.cursor, reading);
    return page(
      { ...second, found: [...first.found, ...second.found] },
      second.isFull ? "more" : "none",
    );
  }),
});
